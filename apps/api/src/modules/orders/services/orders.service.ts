import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { Prisma } from '@storeway/database';
import { InventoryService } from '../../inventory/services/inventory.service';
import { orderTransition } from '../utils/lifecycle';
import type { OrderAction } from '../utils/lifecycle';

const code = (e: unknown) => (e as { code?: string }).code;

export interface NewOrder {
  storeId: string;
  currency: string;
  email: string;
  phone: string;
  address: unknown;
  paymentMethod: string;
  note: string | null;
  idempotencyKey?: string;
  expiresAt: Date;
  totals: { subtotalMinor: number; shippingMinor: number; taxMinor: number; totalMinor: number };
  items: {
    productId: string | null; variantId: string | null; title: string; variantTitle: string; sku: string | null;
    imageUrl: string | null; quantity: number; unitPriceMinor: number; lineTotalMinor: number; reservationId: string | null;
  }[];
}

@Injectable()
export class OrdersService {
  constructor(private readonly inventory: InventoryService) {}

  // ---------- creating ----------
  /** Allocates the next order number and writes the order and its lines in one transaction. */
  async create(o: NewOrder) {
    return prisma.$transaction(async (tx) => {
      const changed = await tx.$executeRaw`
        UPDATE \`Store\` SET \`nextOrderNumber\` = \`nextOrderNumber\` + 1 WHERE id = ${o.storeId}`;
      if (changed === 0) throw new NotFoundException('Store not found');
      const storeCounter = await tx.store.findUnique({
        where: { id: o.storeId },
        select: { nextOrderNumber: true },
      });
      if (!storeCounter) throw new NotFoundException('Store not found');
      const allocatedOrderNumber = storeCounter.nextOrderNumber - 1;
      const order = await tx.order.create({
        data: {
          storeId: o.storeId, number: allocatedOrderNumber, status: 'pending_payment', paymentStatus: 'unpaid',
          paymentMethod: o.paymentMethod, currency: o.currency, email: o.email, phone: o.phone,
          shippingAddress: o.address as Prisma.InputJsonValue, note: o.note, idempotencyKey: o.idempotencyKey,
          expiresAt: o.expiresAt, ...o.totals,
          items: { create: o.items },
        },
        include: { items: true },
      });
      await tx.orderEvent.create({ data: { orderId: order.id, storeId: o.storeId, type: 'created', detail: { paymentMethod: o.paymentMethod } } });
      return order;
    });
  }

  // ---------- lifecycle ----------
  /** Payment accepted (or cash on delivery agreed): stock held for the order leaves the shelf. */
  async confirm(storeId: string, orderId: string, opts: { paid: boolean; actorId?: string }) {
    const order = await this.load(storeId, orderId);
    if (!orderTransition(order.status, 'confirm')) throw new ConflictException(`This order is ${order.status.replace('_', ' ')}`);

    // the hold must still be there, otherwise someone else may have taken the stock
    const ids = order.items.map((i) => i.reservationId).filter((x): x is string => !!x);
    if (ids.length) {
      const live = await prisma.inventoryReservation.count({ where: { id: { in: ids }, status: 'active' } });
      if (live !== ids.length) throw new ConflictException('The stock hold for this order has expired, so it can no longer be confirmed');
    }
    await this.move(storeId, orderId, 'confirm', { paymentStatus: opts.paid ? 'paid' : 'unpaid', expiresAt: null });

    let failed = 0;
    for (const id of ids) {
      try { await this.inventory.commit(storeId, id); } catch { failed++; }
    }
    await this.event(orderId, storeId, 'confirmed', { paid: opts.paid, ...(failed ? { stockCommitFailed: failed } : {}) }, opts.actorId);
    return this.get(storeId, orderId);
  }

  /** Money received. For orders still waiting on payment this also confirms them. */
  async markPaid(storeId: string, orderId: string, actorId?: string) {
    const order = await this.load(storeId, orderId);
    if (order.paymentStatus === 'paid') throw new ConflictException('This order is already paid');
    if (order.status === 'pending_payment') return this.confirm(storeId, orderId, { paid: true, actorId });
    if (!['confirmed', 'fulfilled', 'delivered'].includes(order.status)) throw new ConflictException(`This order is ${order.status}`);
    await prisma.order.updateMany({ where: { id: orderId, storeId, paymentStatus: 'unpaid' }, data: { paymentStatus: 'paid' } });
    await this.event(orderId, storeId, 'paid', undefined, actorId);
    return this.get(storeId, orderId);
  }

  async fulfill(storeId: string, orderId: string, actorId?: string) {
    await this.move(storeId, orderId, 'fulfill', {});
    await this.event(orderId, storeId, 'fulfilled', undefined, actorId);
    return this.get(storeId, orderId);
  }

  /** Delivered. Cash on delivery is paid at the door, so it becomes paid now. */
  async deliver(storeId: string, orderId: string, actorId?: string) {
    const order = await this.load(storeId, orderId);
    await this.move(storeId, orderId, 'deliver', order.paymentMethod === 'cod' ? { paymentStatus: 'paid' } : {});
    await this.event(orderId, storeId, 'delivered', undefined, actorId);
    return this.get(storeId, orderId);
  }

  async cancel(storeId: string, orderId: string, reason?: string, actorId?: string) {
    const order = await this.load(storeId, orderId);
    if (order.status === 'pending_payment') {
      await this.move(storeId, orderId, 'cancel', { cancelledAt: new Date(), expiresAt: null });
      await this.releaseHolds(storeId, order.items.map((i) => i.reservationId), 'released');
    } else if (order.status === 'confirmed') {
      // flip first so a second click cannot restock twice, then put the stock back
      await this.move(storeId, orderId, 'cancel', { cancelledAt: new Date() });
      await this.restock(storeId, order);
    } else {
      throw new ConflictException(`A ${order.status} order cannot be cancelled`);
    }
    await this.event(orderId, storeId, 'cancelled', reason ? { reason: reason.slice(0, 200) } : undefined, actorId);
    return this.get(storeId, orderId);
  }

  /** Unpaid orders whose time ran out. Run by the scheduler; also called opportunistically at checkout. */
  async expireStale(batch = 25): Promise<number> {
    const due = await prisma.order.findMany({
      where: { status: 'pending_payment', expiresAt: { lt: new Date() } },
      include: { items: true }, take: batch, orderBy: { expiresAt: 'asc' },
    });
    let n = 0;
    for (const o of due) {
      const res = await prisma.order.updateMany({ where: { id: o.id, status: 'pending_payment' }, data: { status: 'expired', expiresAt: null } });
      if (res.count === 0) continue;
      await this.releaseHolds(o.storeId, o.items.map((i) => i.reservationId), 'expired');
      await this.event(o.id, o.storeId, 'expired');
      n++;
    }
    return n;
  }

  // ---------- reading ----------
  async list(storeId: string, q: { page?: string; limit?: string; status?: string; q?: string }) {
    const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit ?? '', 10) || 25));
    const page = Math.max(1, Number.parseInt(q.page ?? '', 10) || 1);
    const search = q.q?.trim().replace(/^#/, '').slice(0, 100);
    const where: Prisma.OrderWhereInput = {
      storeId,
      ...(q.status ? { status: q.status } : {}),
      ...(search ? (/^\d{1,9}$/.test(search) ? { number: Number(search) } : { email: { contains: search } }) : {}),
    };
    const [total, rows] = await prisma.$transaction([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, number: true, status: true, paymentStatus: true, paymentMethod: true, email: true,
          totalMinor: true, currency: true, createdAt: true, _count: { select: { items: true } },
        },
      }),
    ]);
    return { items: rows.map(({ _count, ...o }) => ({ ...o, itemCount: _count.items })), total, page, limit };
  }

  async get(storeId: string, orderId: string) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, storeId },
      include: { items: true, events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!order) throw new NotFoundException();
    return order;
  }

  // ---------- helpers ----------
  private async load(storeId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, storeId }, include: { items: true } });
    if (!order) throw new NotFoundException();
    return order;
  }

  /** Changes status only if it still is what we expect, so two clicks cannot both win. */
  private async move(storeId: string, orderId: string, action: OrderAction, extra: Prisma.OrderUpdateManyMutationInput) {
    const order = await prisma.order.findFirst({ where: { id: orderId, storeId }, select: { status: true } });
    if (!order) throw new NotFoundException();
    const next = orderTransition(order.status, action);
    if (!next) throw new ConflictException(`A ${order.status.replace('_', ' ')} order cannot be ${action === 'confirm' ? 'confirmed' : action + 'ed'}`);
    const res = await prisma.order.updateMany({ where: { id: orderId, storeId, status: order.status }, data: { ...extra, status: next } });
    if (res.count === 0) throw new ConflictException('The order was changed by someone else. Please refresh');
  }

  private async releaseHolds(storeId: string, ids: (string | null)[], as: 'released' | 'expired') {
    for (const id of ids) {
      if (!id) continue;
      try { await this.inventory.release(storeId, id, as); } catch { /* already settled or expired */ }
    }
  }

  private async restock(storeId: string, order: { id: string; number: number; items: { id: string; variantId: string | null; quantity: number; reservationId: string | null }[] }) {
    for (const item of order.items) {
      if (!item.variantId || !item.reservationId) continue; // stock was not tracked
      const hold = await prisma.inventoryReservation.findUnique({ where: { id: item.reservationId } });
      await this.inventory.adjust(storeId, item.variantId, {
        delta: item.quantity, reason: 'returned', note: `Order #${order.number} cancelled`,
        locationId: hold?.locationId, idempotencyKey: `order-cancel:${order.id}:${item.id}`,
      });
    }
  }

  private async event(orderId: string, storeId: string, type: string, detail?: Record<string, unknown>, actorId?: string) {
    await prisma.orderEvent.create({ data: { orderId, storeId, type, detail: (detail ?? undefined) as Prisma.InputJsonValue | undefined, actorId } });
  }

  // used by checkout when something fails after the order was written
  isUniqueViolation(e: unknown) {
    return code(e) === 'P2002';
  }
}
