import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import { buildCartView } from '../utils/cart-view';
import type { CartRow, CartView } from '../utils/cart-view';
import { MAX_CART_LINES, MAX_LINE_QUANTITY } from '../validators/cart.validators';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class CartService {
  /** The token is the shopper's only credential. We keep just its hash. */
  async create(storeId: string) {
    const token = randomBytes(32).toString('base64url');
    await prisma.cart.create({ data: { storeId, tokenHash: hashToken(token) } });
    return { token };
  }

  /** A token only works for the store it was created in. */
  async find(storeId: string, token: string) {
    if (!token || token.length > 100) throw new NotFoundException('Cart not found');
    const cart = await prisma.cart.findFirst({ where: { storeId, tokenHash: hashToken(token) } });
    if (!cart) throw new NotFoundException('Cart not found');
    return cart;
  }

  async rows(cartId: string, storeId: string): Promise<CartRow[]> {
    const items = await prisma.cartItem.findMany({ where: { cartId }, orderBy: { createdAt: 'asc' } });
    if (!items.length) return [];
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: items.map((i) => i.variantId) }, storeId },
      include: {
        product: { select: { title: true, handle: true, status: true, images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } } },
        levels: { select: { onHand: true, reserved: true } },
      },
    });
    const byId = new Map<string, (typeof variants)[number]>(variants.map((v) => [v.id, v] as const));
    return items.map((i) => {
      const v = byId.get(i.variantId);
      return {
        itemId: i.id,
        variantId: i.variantId,
        quantity: i.quantity,
        variant: v
          ? {
              title: v.title,
              priceMinor: v.priceMinor,
              trackInventory: v.trackInventory,
              allowBackorder: v.allowBackorder,
              freeStock: v.levels.reduce((n, l) => n + l.onHand - l.reserved, 0),
              image: v.product.images[0]?.url ?? null,
              product: { title: v.product.title, handle: v.product.handle, status: v.product.status },
            }
          : null,
      };
    });
  }

  async view(storeId: string, token: string): Promise<CartView> {
    const cart = await this.find(storeId, token);
    return buildCartView(await this.rows(cart.id, storeId));
  }

  async addItem(storeId: string, token: string, input: { variantId: string; quantity: number }): Promise<CartView> {
    const cart = await this.find(storeId, token);
    const variant = await prisma.productVariant.findFirst({
      where: { id: input.variantId, storeId, product: { status: 'active' } },
      include: { levels: { select: { onHand: true, reserved: true } } },
    });
    if (!variant) throw new NotFoundException('This product is not available');

    const existing = await prisma.cartItem.findUnique({ where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } } });
    if (!existing && (await prisma.cartItem.count({ where: { cartId: cart.id } })) >= MAX_CART_LINES) {
      throw new BadRequestException('Your cart is full');
    }
    const quantity = Math.min(MAX_LINE_QUANTITY, (existing?.quantity ?? 0) + input.quantity);
    this.assertStock(variant, quantity);

    await prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      update: { quantity },
      create: { cartId: cart.id, variantId: variant.id, quantity },
    });
    await prisma.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
    return this.view(storeId, token);
  }

  /** quantity 0 removes the line. */
  async setQuantity(storeId: string, token: string, itemId: string, quantity: number): Promise<CartView> {
    const cart = await this.find(storeId, token);
    const item = await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
    if (!item) throw new NotFoundException('Item not found');
    if (quantity === 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      const variant = await prisma.productVariant.findFirst({
        where: { id: item.variantId, storeId }, include: { levels: { select: { onHand: true, reserved: true } } },
      });
      if (variant) this.assertStock(variant, quantity);
      await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    }
    await prisma.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
    return this.view(storeId, token);
  }

  async clear(cartId: string) {
    await prisma.cartItem.deleteMany({ where: { cartId } });
  }

  private assertStock(
    v: { trackInventory: boolean; allowBackorder: boolean; levels: { onHand: number; reserved: number }[] },
    quantity: number,
  ) {
    if (!v.trackInventory || v.allowBackorder) return;
    const free = v.levels.reduce((n, l) => n + l.onHand - l.reserved, 0);
    if (quantity > free) throw new ConflictException(free > 0 ? `Only ${free} available` : 'Out of stock');
  }
}
