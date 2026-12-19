import { it } from 'vitest';
import assert from 'node:assert/strict';
import { buildCartView } from '../src/modules/cart/utils/cart-view';
import type { CartRow } from '../src/modules/cart/utils/cart-view';
import { validateAddItem, validateSetQuantity } from '../src/modules/cart/validators/cart.validators';
import { computeTotals, shippingFor } from '../src/modules/checkout/utils/totals';
import { normalizePhone, validateAddress, validateCheckout, validateCheckoutSettings } from '../src/modules/checkout/validators/checkout.validators';
import { needsRestockOnCancel, orderTransition } from '../src/modules/orders/utils/lifecycle';

const variant = (over: Record<string, unknown> = {}) => ({
  title: 'M', priceMinor: 500000, trackInventory: true, allowBackorder: false, freeStock: 10, image: null,
  product: { title: 'Shirt', handle: 'shirt', status: 'active' }, ...over,
});

it('cart view: live prices, stock problems, totals', () => {
  const rows: CartRow[] = [
    { itemId: 'a', variantId: 'v1', quantity: 2, variant: variant() },
    { itemId: 'b', variantId: 'v2', quantity: 5, variant: variant({ freeStock: 3 }) },
    { itemId: 'c', variantId: 'v3', quantity: 1, variant: variant({ freeStock: 0 }) },
    { itemId: 'd', variantId: 'v4', quantity: 1, variant: null },
    { itemId: 'e', variantId: 'v5', quantity: 1, variant: variant({ product: { title: 'Old', handle: 'old', status: 'archived' } }) },
    { itemId: 'f', variantId: 'v6', quantity: 50, variant: variant({ freeStock: 0, allowBackorder: true }) },
    { itemId: 'g', variantId: 'v7', quantity: 7, variant: variant({ trackInventory: false, freeStock: 0 }) },
  ];
  const v = buildCartView(rows);
  const by = Object.fromEntries(v.items.map((i) => [i.itemId, i]));
  assert.equal(by.a.problem, null);
  assert.equal(by.a.lineTotalMinor, 1_000_000);
  assert.equal(by.b.problem, 'limited');
  assert.equal(by.b.maxQuantity, 3);
  assert.equal(by.c.problem, 'out_of_stock');
  assert.equal(by.d.problem, 'unavailable');
  assert.equal(by.e.problem, 'unavailable');
  assert.equal(by.e.unitPriceMinor, 0);
  assert.equal(by.f.problem, null);                    // backorders allowed
  assert.equal(by.f.maxQuantity, null);
  assert.equal(by.g.problem, null);                    // stock not tracked
  assert.equal(v.canCheckout, false);                  // problems block checkout
  assert.equal(v.subtotalMinor, 1_000_000 + 50 * 500000 + 7 * 500000);
  assert.equal(v.itemCount, 2 + 5 + 1 + 50 + 7);       // unavailable lines are not counted
  const clean = buildCartView([rows[0]]);
  assert.equal(clean.canCheckout, true);
  assert.equal(buildCartView([]).canCheckout, false);
});

it('cart input validation', () => {
  assert.ok(validateAddItem({ variantId: 'v1' }).ok);
  const q = validateAddItem({ variantId: 'v1', quantity: 3 });
  assert.ok(q.ok && q.value.quantity === 3);
  for (const bad of [{}, { variantId: '' }, { variantId: 'v', quantity: 0 }, { variantId: 'v', quantity: 100 }, { variantId: 'v', quantity: 1.5 }, { variantId: 'v', quantity: '2' }, null]) {
    assert.ok(!validateAddItem(bad).ok, JSON.stringify(bad));
  }
  assert.ok(validateSetQuantity({ quantity: 0 }).ok);
  assert.ok(!validateSetQuantity({ quantity: -1 }).ok);
  assert.ok(!validateSetQuantity({}).ok);
});

it('totals and shipping', () => {
  const rule = { flatMinor: 150000, freeOverMinor: 2_000_000 };
  assert.equal(shippingFor(1_999_999, rule), 150000);
  assert.equal(shippingFor(2_000_000, rule), 0);
  assert.equal(shippingFor(10, { flatMinor: 0, freeOverMinor: null }), 0);
  const t = computeTotals([{ unitPriceMinor: 500000, quantity: 2 }, { unitPriceMinor: 99900, quantity: 1 }], rule);
  assert.ok(t.ok);
  if (t.ok) assert.deepEqual(t.totals, { subtotalMinor: 1_099_900, shippingMinor: 150000, taxMinor: 0, totalMinor: 1_249_900 });
  assert.ok(!computeTotals([{ unitPriceMinor: 1_500_000_000, quantity: 2 }], rule).ok);          // too large
  assert.ok(!computeTotals([{ unitPriceMinor: 1_999_999_999, quantity: 1 }], { flatMinor: 5, freeOverMinor: null }).ok); // shipping pushes it over
  assert.ok(!computeTotals([{ unitPriceMinor: 1.5, quantity: 1 }], rule).ok);
  assert.ok(!computeTotals([{ unitPriceMinor: 100, quantity: 0 }], rule).ok);
  assert.ok(computeTotals([], rule).ok);
});

it('checkout validation', () => {
  assert.equal(normalizePhone('0803 123 4567'), '08031234567');
  assert.equal(normalizePhone('+234 (803) 123-4567'), '+2348031234567');
  for (const bad of ['', 'abc', '123', '1'.repeat(16), '+', null, 12345678, '0803-abc-4567']) assert.equal(normalizePhone(bad), null, String(bad));

  const address = { name: ' Ada Obi ', phone: '0803 123 4567', line1: '12 Allen Ave', city: 'Ikeja', state: 'Lagos' };
  const a = validateAddress(address);
  assert.ok(a.ok && a.value.name === 'Ada Obi' && a.value.country === 'NG' && a.value.line2 === null && a.value.phone === '08031234567');
  assert.ok(!validateAddress({ ...address, city: '' }).ok);
  assert.ok(!validateAddress({ ...address, phone: 'x' }).ok);
  assert.ok(!validateAddress({ ...address, country: 'Nigeria' }).ok);
  assert.ok(!validateAddress({ ...address, line1: 'x'.repeat(201) }).ok);
  assert.ok(!validateAddress(undefined).ok);

  const body = { cartToken: 't'.repeat(43), email: ' ADA@Example.com ', address, paymentMethod: 'cod', note: ' leave at gate ', idempotencyKey: 'abcdefgh-1' };
  const c = validateCheckout(body);
  assert.ok(c.ok && c.value.email === 'ada@example.com' && c.value.note === 'leave at gate' && c.value.paymentMethod === 'cod');
  assert.ok(!validateCheckout({ ...body, paymentMethod: 'online' }).ok);    // not available yet
  assert.ok(!validateCheckout({ ...body, paymentMethod: 'bitcoin' }).ok);
  assert.ok(!validateCheckout({ ...body, email: 'nope' }).ok);
  assert.ok(!validateCheckout({ ...body, cartToken: 'short' }).ok);
  assert.ok(!validateCheckout({ ...body, idempotencyKey: 'x' }).ok);
  assert.ok(!validateCheckout({ ...body, address: {} }).ok);
  assert.ok(!validateCheckout(null).ok);

  assert.ok(validateCheckoutSettings({ shippingFlatMinor: 150000, freeShippingOverMinor: null, codEnabled: false }).ok);
  assert.ok(!validateCheckoutSettings({ shippingFlatMinor: -1 }).ok);
  assert.ok(!validateCheckoutSettings({ shippingFlatMinor: 12.5 }).ok);
  assert.ok(!validateCheckoutSettings({ codEnabled: 'yes' }).ok);
  assert.ok(!validateCheckoutSettings({ freeShippingOverMinor: 3_000_000_000 }).ok);
});

it('order lifecycle only allows sensible moves', () => {
  assert.equal(orderTransition('pending_payment', 'confirm'), 'confirmed');
  assert.equal(orderTransition('pending_payment', 'expire'), 'expired');
  assert.equal(orderTransition('pending_payment', 'cancel'), 'cancelled');
  assert.equal(orderTransition('confirmed', 'fulfill'), 'fulfilled');
  assert.equal(orderTransition('confirmed', 'cancel'), 'cancelled');
  assert.equal(orderTransition('fulfilled', 'deliver'), 'delivered');
  assert.equal(orderTransition('confirmed', 'confirm'), null);        // cannot be paid twice
  assert.equal(orderTransition('confirmed', 'expire'), null);
  assert.equal(orderTransition('fulfilled', 'cancel'), null);         // already shipped
  assert.equal(orderTransition('cancelled', 'fulfill'), null);
  assert.equal(orderTransition('expired', 'confirm'), null);          // cannot be revived
  assert.equal(orderTransition('delivered', 'cancel'), null);
  assert.equal(orderTransition('nonsense', 'cancel'), null);
  assert.equal(orderTransition('__proto__', 'cancel'), null);
  assert.equal(needsRestockOnCancel('confirmed'), true);
  assert.equal(needsRestockOnCancel('pending_payment'), false);
});
