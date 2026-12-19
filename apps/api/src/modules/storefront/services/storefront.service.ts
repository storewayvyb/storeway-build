import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { Prisma } from '@storeway/database';
import type { PageDocument } from '@storeway/builder-sdk';
import { formatMinor } from '@storeway/utilities';
import { collectGridCollections } from '../utils/grid-collections';

const cardSelect = {
  handle: true,
  title: true,
  images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
  variants: { select: { priceMinor: true } },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export interface Card { handle: string; title: string; price: string; image?: string }

@Injectable()
export class StorefrontService {
  /** Public read of the live version only. Looks up the store by subdomain, never by client-supplied id. */
  async getPublishedPage(tenant: string, handle: string) {
    const store = await prisma.store.findUnique({ where: { subdomain: tenant } });
    if (!store) throw new NotFoundException();
    const page = await prisma.page.findUnique({ where: { storeId_handle: { storeId: store.id, handle } } });
    if (!page?.publishedVersionId) throw new NotFoundException();
    const version = await prisma.pageVersion.findUnique({ where: { id: page.publishedVersionId } });
    if (!version) throw new NotFoundException();

    const needed = collectGridCollections(version.document as unknown as PageDocument);
    // keys come from merchant documents, so build on a prototype-less object
    const collections: Record<string, { products: Card[] }> = Object.create(null);
    for (const [key, limit] of needed) {
      collections[key] = { products: await this.cards(store.id, store.currency, key, limit) };
    }
    return {
      document: version.document,
      data: { store: { name: store.name, currency: store.currency }, collections },
    };
  }

  /** One live product with its variants and whether each can be bought right now. */
  async getProduct(tenant: string, handle: string) {
    const store = await prisma.store.findUnique({ where: { subdomain: tenant } });
    if (!store) throw new NotFoundException();
    const p = await prisma.product.findFirst({
      where: { storeId: store.id, handle, status: 'active' },
      include: {
        images: { orderBy: { position: 'asc' }, select: { url: true, alt: true } },
        variants: { orderBy: { position: 'asc' }, include: { levels: { select: { onHand: true, reserved: true } } } },
      },
    });
    if (!p) throw new NotFoundException();
    return {
      title: p.title,
      handle: p.handle,
      description: p.description,
      vendor: p.vendor,
      options: p.options,
      images: p.images,
      variants: p.variants.map((v) => {
        const free = v.levels.reduce((n, l) => n + l.onHand - l.reserved, 0);
        return {
          id: v.id,
          title: v.title,
          optionValues: v.optionValues,
          priceMinor: v.priceMinor,
          compareAtPriceMinor: v.compareAtPriceMinor,
          price: formatMinor(v.priceMinor, store.currency),
          available: !v.trackInventory || v.allowBackorder || free > 0,
        };
      }),
    };
  }

  private async cards(storeId: string, currency: string, handle: string, limit: number): Promise<Card[]> {
    let rows: CardRow[];
    if (handle === 'all') {
      rows = await prisma.product.findMany({
        where: { storeId, status: 'active' }, orderBy: { createdAt: 'desc' }, take: limit, select: cardSelect,
      });
    } else {
      const collection = await prisma.collection.findUnique({ where: { storeId_handle: { storeId, handle } } });
      if (!collection?.published) return [];
      const links = await prisma.collectionProduct.findMany({
        where: { collectionId: collection.id, product: { status: 'active' } },
        orderBy: { position: 'asc' }, take: limit, select: { product: { select: cardSelect } },
      });
      rows = links.map((l) => l.product);
    }
    return rows.map((p) => {
      const prices = p.variants.map((v) => v.priceMinor);
      return {
        handle: p.handle,
        title: p.title,
        price: prices.length ? formatMinor(Math.min(...prices), currency) : '',
        image: p.images[0]?.url,
      };
    });
  }
}
