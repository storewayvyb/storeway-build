import { it } from 'vitest';
import assert from 'node:assert/strict';
import { ShopError, createShop } from '../src/shop';

type Reply = { status: number; body?: unknown };

function setup(script: (method: string, url: string, body: unknown) => Reply) {
  const calls: { method: string; url: string; body: unknown }[] = [];
  globalThis.fetch = (async (url: string, init?: { method?: string; body?: string }) => {
    const call = { method: init?.method ?? 'GET', url: String(url), body: init?.body ? JSON.parse(init.body) : undefined };
    calls.push(call);
    const r = script(call.method, call.url, call.body);
    return { status: r.status, ok: r.status < 300, json: async () => r.body } as unknown as Response;
  }) as typeof fetch;
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  return { calls, data, storage };
}

it('shop client: cart token lifecycle and checkout', async () => {
  let carts = 0;
  const known = new Set<string>();
  const s = setup((method, url) => {
    if (url.endsWith('/carts') && method === 'POST') { const t = 'tok' + ++carts; known.add(t); return { status: 201, body: { token: t } }; }
    const m = /\/carts\/(tok\d+)/.exec(url);
    if (m && !known.has(m[1])) return { status: 404, body: { message: 'Cart not found' } };
    if (url.endsWith('/checkout')) return { status: 201, body: { orderNumber: 1001, status: 'confirmed' } };
    if (url.includes('/products/')) return { status: 200, body: { title: 'Shirt' } };
    return { status: 200, body: { items: [], canCheckout: false } };
  });
  const shop = createShop('demo', { baseUrl: 'http://api.test/v1/', storage: s.storage });

  await shop.cart();                                   // creates a cart on first use
  await shop.add('v1', 2);
  assert.equal(carts, 1);                              // and reuses it afterwards
  assert.equal(s.data.get('sw-cart:demo'), 'tok1');
  assert.ok(s.calls.at(-1)!.url === 'http://api.test/v1/storefront/demo/carts/tok1/items');
  assert.deepEqual(s.calls.at(-1)!.body, { variantId: 'v1', quantity: 2 });

  known.clear();                                       // server forgets the cart
  await shop.cart();
  assert.equal(carts, 2);                              // a fresh one is made and the call retried
  assert.equal(s.data.get('sw-cart:demo'), 'tok2');

  const receipt = await shop.checkout({ email: 'a@b.co', address: { name: 'A', phone: '0803', line1: 'x', city: 'c', state: 's' }, paymentMethod: 'cod' });
  assert.equal(receipt.orderNumber, 1001);
  assert.deepEqual(s.calls.at(-1)!.body && (s.calls.at(-1)!.body as { cartToken: string }).cartToken, 'tok2');
  assert.equal(s.data.has('sw-cart:demo'), false);     // forgotten after a successful order

  assert.equal((await shop.product('a b')).title, 'Shirt');
  assert.ok(s.calls.at(-1)!.url.endsWith('/products/a%20b'));

  // errors keep status and the first message
  const e = setup(() => ({ status: 409, body: { message: 'Some items need attention', errors: ['Shirt: out of stock'] } }));
  const bad = createShop('demo', { baseUrl: 'http://api.test/v1', storage: e.storage });
  e.data.set('sw-cart:demo', 'tokX');
  await assert.rejects(() => bad.add('v1'), (err: unknown) => err instanceof ShopError && err.status === 409 && err.message === 'Shirt: out of stock');
  assert.equal(e.data.get('sw-cart:demo'), 'tokX');    // a 409 does not throw the cart away
});
