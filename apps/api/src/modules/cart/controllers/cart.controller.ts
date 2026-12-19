import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { storeByTenant } from '../../../common/tenant';
import { CartService } from '../services/cart.service';
import type { CartView } from '../utils/cart-view';
import { validateAddItem, validateSetQuantity } from '../validators/cart.validators';
import type { Checked } from '../validators/cart.validators';

type Store = { currency: string; codEnabled: boolean; shippingFlatMinor: number; freeShippingOverMinor: number | null };

/** The cart plus what the checkout page needs to preview shipping and offer payment methods. */
const shape = (store: Store, view: CartView) => ({
  ...view,
  currency: store.currency,
  codEnabled: store.codEnabled,
  shippingFlatMinor: store.shippingFlatMinor,
  freeShippingOverMinor: store.freeShippingOverMinor,
});

function ok<T>(r: Checked<T>): T {
  if (!r.ok) throw new BadRequestException({ message: 'Invalid input', errors: r.errors });
  return r.value;
}

/** Public, no sign-in. The cart token in the URL is the shopper's credential. */
@Controller('storefront/:tenant/carts')
@UseGuards(ThrottlerGuard)
export class CartController {
  constructor(private readonly carts: CartService) {}

  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async create(@Param('tenant') tenant: string) {
    const store = await storeByTenant(tenant);
    return this.carts.create(store.id);
  }

  @Get(':token')
  async get(@Param('tenant') tenant: string, @Param('token') token: string) {
    const store = await storeByTenant(tenant);
    return shape(store, await this.carts.view(store.id, token));
  }

  @Post(':token/items')
  async add(@Param('tenant') tenant: string, @Param('token') token: string, @Body() body: unknown) {
    const store = await storeByTenant(tenant);
    return shape(store, await this.carts.addItem(store.id, token, ok(validateAddItem(body))));
  }

  @Patch(':token/items/:itemId')
  async set(@Param('tenant') tenant: string, @Param('token') token: string, @Param('itemId') itemId: string, @Body() body: unknown) {
    const store = await storeByTenant(tenant);
    return shape(store, await this.carts.setQuantity(store.id, token, itemId, ok(validateSetQuantity(body))));
  }

  @Delete(':token/items/:itemId')
  async remove(@Param('tenant') tenant: string, @Param('token') token: string, @Param('itemId') itemId: string) {
    const store = await storeByTenant(tenant);
    return shape(store, await this.carts.setQuantity(store.id, token, itemId, 0));
  }
}
