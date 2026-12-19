import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { Prisma } from '@storeway/database';
import { pickLocation, planAdjustment, transition } from '../utils/stock';
import type { ReservationStatus } from '../utils/stock';
import type { AdjustInput } from '../validators/inventory.validators';

const code = (e: unknown) => (e as { code?: string }).code;
const target = (e: unknown) => JSON.stringify((e as { meta?: { target?: unknown } }).meta?.target ?? '');

/**
 * The store's default location. Call it OUTSIDE a transaction: a failed insert (two requests
 * racing to create it) would otherwise poison the transaction.
 */
export async function ensureDefaultLocation(db: Prisma.TransactionClient, storeId: string) {
  const existing = await db.location.findFirst({ where: { storeId, isDefault: true } });
  if (existing) return existing;
  try {
    return await db.location.create({ data: { storeId, name: 'Main warehouse', isDefault: true } });
  } catch (e) {
    if (code(e) === 'P2002') {
      const again = await db.location.findFirst({ where: { storeId, isDefault: true } });
      if (again) return again;
    }
    throw e;
  }
}

@Injectable()
export class InventoryService {
  // ---------- locations ----------
  async listLocations(storeId: string) {
    await ensureDefaultLocation(prisma, storeId);
    return prisma.location.findMany({ where: { storeId }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] });
  }

  async createLocation(storeId: string, name: unknown) {
    const n = typeof name === 'string' ? name.trim() : '';
    if (!n || n.length > 80) throw new BadRequestException('name is required (max 80 characters)');
    await ensureDefaultLocation(prisma, storeId);
    return prisma.location.create({ data: { storeId, name: n } });
  }

  // ---------- reading ----------
  async levelsForVariant(storeId: string, variantId: string) {
    const variant = await prisma.productVariant.findFirst({ where: { id: variantId, storeId }, select: { id: true } });
    if (!variant) throw new NotFoundException('Variant not found');
    const levels = await prisma.inventoryLevel.findMany({ where: { storeId, variantId }, include: { location: true } });
    return levels.map((l) => ({
      locationId: l.locationId,
      location: l.location.name,
      onHand: l.onHand,
      reserved: l.reserved,
      available: l.onHand - l.reserved,
    }));
  }

  listMovements(storeId: string, variantId?: string, limit = 50) {
    return prisma.inventoryMovement.findMany({
      where: { storeId, ...(variantId ? { variantId } : {}) },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Math.max(1, limit)),
    });
  }

  /** One row per variant with stock added up across locations. For the dashboard's inventory table. */
  async overview(storeId: string, q: { page?: string; limit?: string; q?: string }) {
    const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit ?? '', 10) || 25));
    const page = Math.max(1, Number.parseInt(q.page ?? '', 10) || 1);
    const search = q.q?.trim().slice(0, 100);
    const where: Prisma.ProductVariantWhereInput = {
      storeId,
      product: { status: { not: 'archived' } },
      ...(search
        ? {
            OR: [
              { sku: { contains: search } },
              { title: { contains: search } },
              { product: { title: { contains: search } } },
            ],
          }
        : {}),
    };
    const [total, rows] = await prisma.$transaction([
      prisma.productVariant.count({ where }),
      prisma.productVariant.findMany({
        where,
        orderBy: [{ product: { title: 'asc' } }, { position: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: { product: { select: { id: true, title: true } }, levels: { select: { onHand: true, reserved: true } } },
      }),
    ]);
    const items = rows.map((v) => {
      const onHand = v.levels.reduce((n, l) => n + l.onHand, 0);
      const reserved = v.levels.reduce((n, l) => n + l.reserved, 0);
      return {
        variantId: v.id, productId: v.product.id, productTitle: v.product.title, variantTitle: v.title,
        sku: v.sku, trackInventory: v.trackInventory, onHand, reserved, available: onHand - reserved,
      };
    });
    return { items, total, page, limit };
  }

  // ---------- manual stock changes (merchant) ----------
  /**
   * Adds or removes stock. Every change writes an immutable movement row, units reserved by carts
   * and orders can never be removed, and an idempotency key makes a retried request harmless.
   */
  async adjust(storeId: string, variantId: string, input: AdjustInput, actorId?: string) {
    const location = input.locationId
      ? await prisma.location.findFirst({ where: { id: input.locationId, storeId, active: true } })
      : await ensureDefaultLocation(prisma, storeId);
    if (!location) throw new NotFoundException('Location not found');

    const replay = async () => {
      const prev = await prisma.inventoryMovement.findUnique({
        where: { storeId_idempotencyKey: { storeId, idempotencyKey: input.idempotencyKey! } },
      });
      return prev ? { movement: prev, replayed: true } : null;
    };

    try {
      return await prisma.$transaction(async (tx) => {
        const variant = await tx.productVariant.findFirst({ where: { id: variantId, storeId } });
        if (!variant) throw new NotFoundException('Variant not found');
        let level = await tx.inventoryLevel.findUnique({ where: { variantId_locationId: { variantId, locationId: location.id } } });
        level ??= await tx.inventoryLevel.create({ data: { storeId, variantId, locationId: location.id } });

        const plan = planAdjustment(level, input.delta);
        if (!plan.ok) throw new BadRequestException(plan.error);
        // only write if nobody changed the level since we read it
        const res = await tx.inventoryLevel.updateMany({ where: { id: level.id, onHand: level.onHand }, data: { onHand: plan.onHand } });
        if (res.count === 0) throw new ConflictException('Stock changed while saving. Please retry');

        const movement = await tx.inventoryMovement.create({
          data: {
            storeId, variantId, locationId: location.id, delta: input.delta, onHandAfter: plan.onHand,
            reason: input.reason, note: input.note, actorId, idempotencyKey: input.idempotencyKey,
          },
        });
        return { movement, replayed: false };
      });
    } catch (e) {
      if (code(e) === 'P2002') {
        if (input.idempotencyKey && target(e).includes('idempotencyKey')) {
          const again = await replay();
          if (again) return again;
        }
        throw new ConflictException('Please retry');
      }
      throw e;
    }
  }

  // ---------- reservations (used by cart and checkout) ----------
  /**
   * Holds units for a cart or order. The check and the increment are ONE SQL statement, so two
   * shoppers can never both get the last unit. Returns null when the variant does not track stock.
   */
  async reserve(storeId: string, variantId: string, quantity: number, reference: string, ttlSeconds = 900) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) throw new BadRequestException('quantity must be 1 to 1000');
    if (!reference || reference.length > 100) throw new BadRequestException('reference is required');
    const variant = await prisma.productVariant.findFirst({ where: { id: variantId, storeId } });
    if (!variant) throw new NotFoundException('Variant not found');
    if (!variant.trackInventory) return null;

    let levels = await prisma.inventoryLevel.findMany({ where: { storeId, variantId, location: { active: true } }, include: { location: true } });
    if (!levels.length && variant.allowBackorder) {
      const loc = await ensureDefaultLocation(prisma, storeId);
      await prisma.inventoryLevel.upsert({
        where: { variantId_locationId: { variantId, locationId: loc.id } },
        update: {}, create: { storeId, variantId, locationId: loc.id },
      });
      levels = await prisma.inventoryLevel.findMany({ where: { storeId, variantId, location: { active: true } }, include: { location: true } });
    }
    const locationId = pickLocation(
      levels.map((l) => ({ locationId: l.locationId, onHand: l.onHand, reserved: l.reserved, isDefault: l.location.isDefault })),
      quantity,
      variant.allowBackorder,
    );
    const level = levels.find((l) => l.locationId === locationId);
    if (!level) throw new ConflictException('Not enough stock');

    return prisma.$transaction(async (tx) => {
      const changed = await tx.$executeRaw`
        UPDATE \`InventoryLevel\`
           SET reserved = reserved + ${quantity}, \`updatedAt\` = NOW()
         WHERE id = ${level.id}
           AND (${variant.allowBackorder} = 1 OR \`onHand\` - reserved >= ${quantity})`;
      if (changed === 0) throw new ConflictException('Not enough stock');
      return tx.inventoryReservation.create({
        data: { storeId, variantId, locationId: level.locationId, quantity, reference, expiresAt: new Date(Date.now() + ttlSeconds * 1000) },
      });
    });
  }

  /** The order is paid: the held units leave stock for good and a "sold" movement is written. */
  async commit(storeId: string, reservationId: string) {
    return prisma.$transaction(async (tx) => {
      const r = await tx.inventoryReservation.findFirst({ where: { id: reservationId, storeId } });
      if (!r) throw new NotFoundException('Reservation not found');
      if (!transition(r.status as ReservationStatus, 'commit')) throw new ConflictException(`Reservation is already ${r.status}`);
      const flipped = await tx.inventoryReservation.updateMany({ where: { id: r.id, status: 'active' }, data: { status: 'committed' } });
      if (flipped.count === 0) throw new ConflictException('Reservation was already settled');

      const changed = await tx.$executeRaw`
        UPDATE \`InventoryLevel\`
           SET \`onHand\` = \`onHand\` - ${r.quantity}, reserved = reserved - ${r.quantity}, \`updatedAt\` = NOW()
         WHERE \`variantId\` = ${r.variantId} AND \`locationId\` = ${r.locationId} AND reserved >= ${r.quantity}`;
      if (changed === 0) throw new ConflictException('Stock level is out of sync for this reservation');
      const stock = await tx.inventoryLevel.findFirst({
        where: { variantId: r.variantId, locationId: r.locationId, storeId },
        select: { onHand: true },
      });
      if (!stock) throw new ConflictException('Stock level is missing for this reservation');
      await tx.inventoryMovement.create({
        data: {
          storeId, variantId: r.variantId, locationId: r.locationId, delta: -r.quantity,
          onHandAfter: stock.onHand, reason: 'sold', reference: r.reference,
        },
      });
      return { id: r.id, status: 'committed' as const };
    });
  }

  /** Give held units back (cart abandoned, order cancelled). Also used for expiry. */
  async release(storeId: string, reservationId: string, as: 'released' | 'expired' = 'released') {
    return prisma.$transaction(async (tx) => {
      const r = await tx.inventoryReservation.findFirst({ where: { id: reservationId, storeId } });
      if (!r) throw new NotFoundException('Reservation not found');
      const next = transition(r.status as ReservationStatus, as === 'expired' ? 'expire' : 'release');
      if (!next) throw new ConflictException(`Reservation is already ${r.status}`);
      const flipped = await tx.inventoryReservation.updateMany({ where: { id: r.id, status: 'active' }, data: { status: next } });
      if (flipped.count === 0) throw new ConflictException('Reservation was already settled');
      const n = await tx.$executeRaw`
        UPDATE \`InventoryLevel\` SET reserved = reserved - ${r.quantity}, \`updatedAt\` = NOW()
         WHERE \`variantId\` = ${r.variantId} AND \`locationId\` = ${r.locationId} AND reserved >= ${r.quantity}`;
      if (n === 0) throw new ConflictException('Stock level is out of sync for this reservation');
      return { id: r.id, status: next };
    });
  }

  /** For the scheduler: free everything whose hold has run out. Safe to run on several instances. */
  async releaseExpired(batch = 100): Promise<number> {
    const due = await prisma.inventoryReservation.findMany({
      where: { status: 'active', expiresAt: { lt: new Date() } },
      orderBy: { expiresAt: 'asc' },
      take: batch,
    });
    let freed = 0;
    for (const r of due) {
      try {
        await this.release(r.storeId, r.id, 'expired');
        freed++;
      } catch {
        /* another worker got there first */
      }
    }
    return freed;
  }
}
