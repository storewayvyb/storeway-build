import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import { slugify, uniqueHandle } from '@storeway/utilities';
import type { CollectionInput } from '../validators/collection.validators';

const code = (e: unknown) => (e as { code?: string }).code;

@Injectable()
export class CollectionsService {
  async list(storeId: string) {
    const rows = await prisma.collection.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { products: true } } },
    });
    return rows.map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));
  }

  async get(storeId: string, id: string) {
    const c = await prisma.collection.findFirst({
      where: { id, storeId },
      include: {
        products: {
          orderBy: { position: 'asc' },
          include: { product: { select: { id: true, title: true, handle: true, status: true } } },
        },
      },
    });
    if (!c) throw new NotFoundException();
    const { products, ...rest } = c;
    return { ...rest, products: products.map((p) => ({ ...p.product, position: p.position })) };
  }

  async create(storeId: string, input: Partial<CollectionInput>) {
    const base = input.handle ?? slugify(input.title ?? '');
    const rows = await prisma.collection.findMany({ where: { storeId, handle: { startsWith: base } }, select: { handle: true } });
    const taken = new Set<string>(rows.map((r) => r.handle));
    if (input.handle && taken.has(input.handle)) throw new ConflictException('A collection with this handle already exists');
    try {
      return await prisma.collection.create({
        data: {
          storeId, title: input.title!, handle: input.handle ?? uniqueHandle(base, taken),
          description: input.description ?? null, published: input.published ?? false,
        },
      });
    } catch (e) {
      if (code(e) === 'P2002') throw new ConflictException('A collection with this handle already exists');
      throw e;
    }
  }

  async update(storeId: string, id: string, patch: Partial<CollectionInput>) {
    const res = await prisma.collection.updateMany({
      where: { id, storeId },
      data: { title: patch.title, handle: patch.handle, description: patch.description, published: patch.published },
    }).catch((e: unknown) => {
      if (code(e) === 'P2002') throw new ConflictException('A collection with this handle already exists');
      throw e;
    });
    if (res.count === 0) throw new NotFoundException();
    return this.get(storeId, id);
  }

  async remove(storeId: string, id: string) {
    const res = await prisma.collection.deleteMany({ where: { id, storeId } });
    if (res.count === 0) throw new NotFoundException();
    return { id, deleted: true };
  }

  /** Replaces the collection's products with this list, in this order. Every id must belong to the store. */
  async setProducts(storeId: string, id: string, productIds: string[]) {
    const collection = await prisma.collection.findFirst({ where: { id, storeId }, select: { id: true } });
    if (!collection) throw new NotFoundException();
    const owned = await prisma.product.count({ where: { storeId, id: { in: productIds } } });
    if (owned !== productIds.length) throw new BadRequestException('Some products were not found in this store');
    await prisma.$transaction([
      prisma.collectionProduct.deleteMany({ where: { collectionId: id } }),
      prisma.collectionProduct.createMany({ data: productIds.map((productId, position) => ({ collectionId: id, productId, position })) }),
    ]);
    return this.get(storeId, id);
  }
}
