import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { prisma } from '@storeway/database';
import { storeByTenant } from '../../../common/tenant';
import { CartService } from '../../cart/services/cart.service';
import { buildCartView } from '../../cart/utils/cart-view';
import { InventoryService } from '../../inventory/services/inventory.service';
import { OrdersService } from '../../orders/services/orders.service';
import { computeTotals } from '../utils/totals';
import type { CheckoutInput } from '../validators/checkout.validators';

const HOLD_SECONDS = { cod: 15 * 60, bank_transfer: 24 * 60 * 60 } as const;

type OrderWithItems = Awaited<ReturnType<OrdersService['create']>>;

function receipt(order: OrderWithItems, replayed: boolean) {
  return {
    orderNumber: order.number,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    subtotalMinor: order.subtotalMinor,
    shippingMinor: order.shippingMinor,
    totalMinor: order.totalMinor,
    email: order.email,
    items: order.items.map((i) => ({ title: i.title, variantTitle: i.variantTitle, quantity: i.quantity, unitPriceMinor: i.unitPriceMinor, lineTotalMinor: i.lineTotalMinor })),
    replayed,
  };
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly carts: CartService,
    private readonly inventory: InventoryService,
    private readonly orders: OrdersService,
  ) {}

  /**
   * Turns the cart into an order. Prices and stock are re-read here, and stock is held with one
   * atomic statement per line, so what the shopper pays for is what the store actually has.
   */
  async place(tenant: string, input: CheckoutInput) {
    const store = await storeByTenant(tenant);
    if (input.paymentMethod === 'cod' && !store.codEnabled) throw new BadRequestException('Cash on delivery is not available for this store');

    if (input.idempotencyKey) {
      const prev = await prisma.order.findUnique({
        where: { storeId_idempotencyKey: { storeId: store.id, idempotencyKey: input.idempotencyKey } },
        include: { items: true },
      });
      if (prev) return receipt(prev, true);
    }

    // free up stock held by abandoned checkouts before looking at what is left
    await this.orders.expireStale(10).catch(() => 0);
    await this.inventory.releaseExpired(25).catch(() => 0);

    const cart = await this.carts.find(store.id, input.cartToken);
    const view = buildCartView(await this.carts.rows(cart.id, store.id));
    if (!view.items.length) throw new BadRequestException('Your cart is empty');
    if (!view.canCheckout) {
      throw new ConflictException({
        message: 'Some items in your cart need attention',
        errors: view.items.filter((i) => i.problem).map((i) => `${i.productTitle}${i.variantTitle && i.variantTitle !== 'Default' ? ` (${i.variantTitle})` : ''}: ${describe(i.problem!, i.maxQuantity)}`),
      });
    }
    const totals = computeTotals(view.items, { flatMinor: store.shippingFlatMinor, freeOverMinor: store.freeShippingOverMinor });
    if (!totals.ok) throw new BadRequestException(totals.error);

    // hold the stock, line by line; undo everything if any line fails
    const ttl = HOLD_SECONDS[input.paymentMethod];
    const holds = new Map<string, string | null>();
    try {
      for (const line of view.items) {
        const r = await this.inventory.reserve(store.id, line.variantId, line.quantity, `cart:${cart.id}`, ttl);
        holds.set(line.itemId, r?.id ?? null);
      }
    } catch (e) {
      await this.release(store.id, holds);
      if (e instanceof ConflictException) throw new ConflictException('Some items just sold out. Please review your cart');
      throw e;
    }

    const variants = await prisma.productVariant.findMany({
      where: { id: { in: view.items.map((i) => i.variantId) }, storeId: store.id },
      select: { id: true, productId: true, sku: true },
    });
    const meta = new Map<string, (typeof variants)[number]>(variants.map((v) => [v.id, v] as const));

    let order: OrderWithItems;
    try {
      order = await this.orders.create({
        storeId: store.id, currency: store.currency, email: input.email, phone: input.address.phone, address: input.address,
        paymentMethod: input.paymentMethod, note: input.note, idempotencyKey: input.idempotencyKey,
        expiresAt: new Date(Date.now() + ttl * 1000), totals: totals.totals,
        items: view.items.map((l) => ({
          productId: meta.get(l.variantId)?.productId ?? null, variantId: l.variantId, title: l.productTitle, variantTitle: l.variantTitle,
          sku: meta.get(l.variantId)?.sku ?? null, imageUrl: l.image, quantity: l.quantity, unitPriceMinor: l.unitPriceMinor,
          lineTotalMinor: l.lineTotalMinor, reservationId: holds.get(l.itemId) ?? null,
        })),
      });
    } catch (e) {
      await this.release(store.id, holds);
      if (this.orders.isUniqueViolation(e) && input.idempotencyKey) {
        const again = await prisma.order.findUnique({
          where: { storeId_idempotencyKey: { storeId: store.id, idempotencyKey: input.idempotencyKey } }, include: { items: true },
        });
        if (again) return receipt(again, true);
      }
      throw e;
    }

    // cash on delivery needs no payment step, so it is confirmed right away
    if (input.paymentMethod === 'cod') {
      await this.orders.confirm(store.id, order.id, { paid: false });
      order = { ...(await this.orders.get(store.id, order.id)) };
    }
    await this.carts.clear(cart.id);
    return receipt(order, false);
  }

  private async release(storeId: string, holds: Map<string, string | null>) {
    for (const id of holds.values()) {
      if (!id) continue;
      try { await this.inventory.release(storeId, id); } catch { /* already settled */ }
    }
  }
}

function describe(problem: string, max: number | null): string {
  if (problem === 'unavailable') return 'no longer available';
  if (problem === 'out_of_stock') return 'out of stock';
  return `only ${max} left`;
}
