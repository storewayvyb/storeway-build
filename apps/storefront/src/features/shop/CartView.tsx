'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShopBase } from './ShopBase';
import { createShop, ShopError } from '@storeway/api-client';
import type { ShopCart } from '@storeway/api-client';
import { formatMinor } from '@storeway/utilities';

export function CartView({ tenant }: { tenant: string }) {
  const base = useShopBase();
  const shop = useMemo(() => createShop(tenant), [tenant]);
  const [cart, setCart] = useState<ShopCart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = useCallback(async (fn: () => Promise<ShopCart>) => {
    setBusy(true);
    setError(null);
    try {
      setCart(await fn());
    } catch (e) {
      setError(e instanceof ShopError ? e.message : 'Something went wrong. Please try again');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void apply(() => shop.cart()); }, [apply, shop]);

  if (!cart) return <p className="p-6">{error ?? 'Loading your cart…'}</p>;
  const money = (n: number) => formatMinor(n, cart.currency);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Your cart</h1>
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {cart.items.length === 0 ? (
        <p>Your cart is empty. <Link className="underline" href={base || '/'}>Keep shopping</Link></p>
      ) : (
        <>
          <ul className="divide-y rounded border bg-white">
            {cart.items.map((i) => (
              <li key={i.itemId} className="flex items-center gap-4 p-4">
                {i.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.image} alt="" className="h-16 w-16 rounded object-cover" />
                ) : (
                  <span className="h-16 w-16 rounded bg-neutral-200" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{i.productTitle}</div>
                  {i.variantTitle && i.variantTitle !== 'Default' && <div className="text-sm text-neutral-500">{i.variantTitle}</div>}
                  {i.problem === 'unavailable' && <div className="text-sm text-red-600">No longer available. Please remove it.</div>}
                  {i.problem === 'out_of_stock' && <div className="text-sm text-red-600">Out of stock. Please remove it.</div>}
                  {i.problem === 'limited' && <div className="text-sm text-red-600">Only {i.maxQuantity} left. Lower the quantity.</div>}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" className="h-8 w-8 rounded border" disabled={busy} aria-label="Fewer" onClick={() => apply(() => shop.setQuantity(i.itemId, i.quantity - 1))}>−</button>
                  <span className="w-8 text-center">{i.quantity}</span>
                  <button type="button" className="h-8 w-8 rounded border" disabled={busy || i.quantity >= 99 || i.maxQuantity !== null && i.quantity >= i.maxQuantity} aria-label="More" onClick={() => apply(() => shop.setQuantity(i.itemId, i.quantity + 1))}>+</button>
                </div>
                <div className="w-28 text-right">{i.problem === 'unavailable' ? '' : money(i.lineTotalMinor)}</div>
                <button type="button" className="text-sm text-neutral-500 underline" disabled={busy} onClick={() => apply(() => shop.remove(i.itemId))}>Remove</button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between text-lg">
            <span>Subtotal</span><span className="font-semibold">{money(cart.subtotalMinor)}</span>
          </div>
          <p className="text-sm text-neutral-500">Shipping is worked out at checkout.</p>
          {cart.canCheckout ? (
            <Link href={`${base}/checkout`} className="block rounded bg-black px-6 py-3 text-center text-white">Checkout</Link>
          ) : (
            <p className="text-sm text-red-600">Fix the items marked above to continue.</p>
          )}
        </>
      )}
    </main>
  );
}
