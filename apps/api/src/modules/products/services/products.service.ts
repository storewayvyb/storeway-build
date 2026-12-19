import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { Prisma } from '@storeway/database';
import { slugify, uniqueHandle } from '@storeway/utilities';
import { ensureDefaultLocation } from '../../inventory/services/inventory.service';
import { MAX_VARIANTS, comboKey, variantTitle } from '../utils/variants';
import type { OptionDef } from '../utils/variants';
import { PRODUCT_STATUSES, validateVariantCreate } from '../validators/product.validators';
import type { ProductInput, ProductPatch, VariantInput } from '../validators/product.validators';

const code = (e: unknown) => (e as { code?: string }).code;
const target = (e: unknown) => JSON.stringify((e as { meta?: { target?: unknown } }).meta?.target ?? '');
const asJson = (v: unknown) => v as Prisma.InputJsonValue;

function conflictFor(e: unknown): never {
  if (code(e) === 'P2002') {
    throw new ConflictException(target(e).includes('sku') ? 'A variant with this SKU already exists' : 'A product with this handle already exists');
  }
  throw e;
}

@Injectable()
export class ProductsService {
  async list(storeId: string, q: { page?: string; limit?: string; q?: string; status?: string }) {
    const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit ?? '', 10) || 25));
    const page = Math.max(1, Number.parseInt(q.page ?? '', 10) || 1);
    const search = q.q?.trim().slice(0, 100);
    const where: Prisma.ProductWhereInput = {
      storeId,
      ...(q.status && (PRODUCT_STATUSES as readonly string[]).includes(q.status) ? { status: q.status } : {}),
      ...(search ? { title: { contains: search } } : {}),
    };
    const [total, rows] = await prisma.$transaction([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, title: true, handle: true, status: true, vendor: true, updatedAt: true,
          images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
          variants: { select: { priceMinor: true } },
        },
      }),
    ]);
    const items = rows.map((p) => {
      const prices = p.variants.map((v) => v.priceMinor);
      return {
        id: p.id, title: p.title, handle: p.handle, status: p.status, vendor: p.vendor, updatedAt: p.updatedAt,
        image: p.images[0]?.url ?? null, variantCount: prices.length,
        minPriceMinor: prices.length ? Math.min(...prices) : null, maxPriceMinor: prices.length ? Math.max(...prices) : null,
      };
    });
    return { items, total, page, limit };
  }

  async get(storeId: string, id: string) {
    const product = await prisma.product.findFirst({
      where: { id, storeId },
      include: {
        images: { orderBy: { position: 'asc' } },
        variants: { orderBy: { position: 'asc' }, include: { levels: { include: { location: { select: { name: true } } } } } },
      },
    });
    if (!product) throw new NotFoundException();
    return {
      ...product,
      variants: product.variants.map(({ levels, ...v }) => ({
        ...v,
        stock: levels.map((l) => ({ locationId: l.locationId, location: l.location.name, onHand: l.onHand, reserved: l.reserved, available: l.onHand - l.reserved })),
      })),
    };
  }

  async create(storeId: string, input: ProductInput) {
    const base = input.handle ?? slugify(input.title);
    const rows = await prisma.product.findMany({ where: { storeId, handle: { startsWith: base } }, select: { handle: true } });
    const taken = new Set<string>(rows.map((r) => r.handle));
    if (input.handle && taken.has(input.handle)) throw new ConflictException('A product with this handle already exists');
    const handle = input.handle ?? uniqueHandle(base, taken);

    const stocked = input.variants.some((v) => v.trackInventory && v.initialStock > 0);
    const location = stocked ? await ensureDefaultLocation(prisma, storeId) : null;

    try {
      return await prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            storeId, title: input.title, handle, description: input.description, status: input.status,
            vendor: input.vendor, tags: input.tags, options: asJson(input.options),
            variants: { create: input.variants.map((v, i) => this.variantData(storeId, v, input.options, i)) },
            images: { create: input.images.map((img, i) => ({ storeId, url: img.url, alt: img.alt, position: i })) },
          },
          include: { variants: { orderBy: { position: 'asc' } } },
        });
        if (location) {
          for (const [i, v] of input.variants.entries()) {
            if (v.trackInventory && v.initialStock > 0) await this.seedStock(tx, storeId, product.variants[i].id, location.id, v.initialStock);
          }
        }
        return { id: product.id, handle: product.handle };
      });
    } catch (e) {
      return conflictFor(e);
    }
  }

  async update(storeId: string, id: string, patch: ProductPatch) {
    const exists = await prisma.product.findFirst({ where: { id, storeId }, select: { id: true } });
    if (!exists) throw new NotFoundException();
    await prisma.$transaction(async (tx) => {
      if (patch.images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({ data: patch.images.map((img, i) => ({ productId: id, storeId, url: img.url, alt: img.alt, position: i })) });
      }
      await tx.product.update({
        where: { id },
        data: { title: patch.title, description: patch.description, status: patch.status, vendor: patch.vendor, tags: patch.tags },
      });
    });
    return this.get(storeId, id);
  }

  /** Products are archived, not erased: orders will refer to them later. */
  async archive(storeId: string, id: string) {
    const res = await prisma.product.updateMany({ where: { id, storeId }, data: { status: 'archived' } });
    if (res.count === 0) throw new NotFoundException();
    return { id, status: 'archived' };
  }

  // ---------- variants ----------
  async addVariant(storeId: string, productId: string, body: unknown) {
    const product = await prisma.product.findFirst({ where: { id: productId, storeId }, include: { variants: true } });
    if (!product) throw new NotFoundException();
    const options = product.options as unknown as OptionDef[];
    const checked = validateVariantCreate(body, options);
    if (!checked.ok) throw new BadRequestException({ message: 'Invalid input', errors: checked.errors });
    if (product.variants.length >= MAX_VARIANTS) throw new BadRequestException(`A product can have at most ${MAX_VARIANTS} variants`);
    const key = comboKey(checked.value.optionValues, options);
    if (product.variants.some((v) => comboKey(v.optionValues as Record<string, string>, options) === key)) {
      throw new ConflictException('A variant with these options already exists');
    }
    const v = checked.value;
    const location = v.trackInventory && v.initialStock > 0 ? await ensureDefaultLocation(prisma, storeId) : null;
    const position = product.variants.reduce((m, x) => Math.max(m, x.position), -1) + 1;
    try {
      return await prisma.$transaction(async (tx) => {
        const created = await tx.productVariant.create({ data: { productId, ...this.variantData(storeId, v, options, position) } });
        if (location) await this.seedStock(tx, storeId, created.id, location.id, v.initialStock);
        return created;
      });
    } catch (e) {
      return conflictFor(e);
    }
  }

  async updateVariant(storeId: string, productId: string, variantId: string, patch: Partial<VariantInput>) {
    const current = await prisma.productVariant.findFirst({ where: { id: variantId, productId, storeId } });
    if (!current) throw new NotFoundException();
    const price = patch.priceMinor ?? current.priceMinor;
    const compare = patch.compareAtPriceMinor === undefined ? current.compareAtPriceMinor : patch.compareAtPriceMinor;
    if (compare !== null && compare <= price) throw new BadRequestException('compareAtPriceMinor must be higher than priceMinor');
    try {
      return await prisma.productVariant.update({
        where: { id: variantId },
        data: {
          sku: patch.sku, priceMinor: patch.priceMinor, compareAtPriceMinor: patch.compareAtPriceMinor,
          weightGrams: patch.weightGrams, barcode: patch.barcode,
          trackInventory: patch.trackInventory, allowBackorder: patch.allowBackorder,
        },
      });
    } catch (e) {
      return conflictFor(e);
    }
  }

  async removeVariant(storeId: string, productId: string, variantId: string) {
    const variants = await prisma.productVariant.findMany({ where: { productId, storeId }, select: { id: true } });
    if (!variants.some((v) => v.id === variantId)) throw new NotFoundException();
    if (variants.length <= 1) throw new BadRequestException('A product needs at least one variant. Archive the product instead');
    await prisma.productVariant.delete({ where: { id: variantId } });
    return { id: variantId, deleted: true };
  }

  // ---------- helpers ----------
  private variantData(storeId: string, v: VariantInput, options: OptionDef[], position: number) {
    return {
      storeId, sku: v.sku, title: variantTitle(v.optionValues, options), optionValues: asJson(v.optionValues),
      priceMinor: v.priceMinor, compareAtPriceMinor: v.compareAtPriceMinor, weightGrams: v.weightGrams,
      barcode: v.barcode, trackInventory: v.trackInventory, allowBackorder: v.allowBackorder, position,
    };
  }

  private async seedStock(tx: Prisma.TransactionClient, storeId: string, variantId: string, locationId: string, qty: number) {
    await tx.inventoryLevel.create({ data: { storeId, variantId, locationId, onHand: qty } });
    await tx.inventoryMovement.create({
      data: { storeId, variantId, locationId, delta: qty, onHandAfter: qty, reason: 'received', note: 'Initial stock' },
    });
  }
}
