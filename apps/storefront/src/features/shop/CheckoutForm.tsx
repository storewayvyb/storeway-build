'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useShopBase } from './ShopBase';
import { createShop, ShopError } from '@storeway/api-client';
import type { ShopCart, ShopReceipt } from '@storeway/api-client';
import { formatMinor, shippingFor } from '@storeway/utilities';

const input = 'mt-1 w-full rounded border border-neutral-300 px-3 py-2';

export function CheckoutForm({ tenant }: { tenant: string }) {
  const base = useShopBase();
  const shop = useMemo(() => createShop(tenant), [tenant]);
  const [cart, setCart] = useState<ShopCart | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ShopReceipt | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ email: '', name: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', note: '' });
  const [method, setMethod] = useState<'cod' | 'bank_transfer'>('bank_transfer');
  // one key per form: pressing "Place order" twice cannot create two orders
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    shop.cart().then((c) => { setCart(c); if (c.codEnabled) setMethod('cod'); }).catch((e: unknown) => setLoadError(e instanceof Error ? e.message : 'Could not load your cart'));
  }, [shop]);

  if (receipt) {
    const money = (n: number) => formatMinor(n, receipt.currency);
    return (
      <main className="mx-auto max-w-xl space-y-3 p-6">
        <h1 className="text-2xl font-semibold">Thank you! Order #{receipt.orderNumber} is placed.</h1>
        <p>A confirmation will be sent to {receipt.email}.</p>
        <p>{receipt.paymentMethod === 'cod' ? `Please have ${money(receipt.totalMinor)} ready when your order arrives.` : 'The store will send you their bank details to complete payment. Your items are held for 24 hours.'}</p>
        <ul className="divide-y rounded border bg-white text-sm">
          {receipt.items.map((i, n) => (
            <li key={n} className="flex justify-between p-3"><span>{i.title}{i.variantTitle !== 'Default' ? ` · ${i.variantTitle}` : ''} × {i.quantity}</span><span>{money(i.lineTotalMinor)}</span></li>
          ))}
          <li className="flex justify-between p-3"><span>Shipping</span><span>{money(receipt.shippingMinor)}</span></li>
          <li className="flex justify-between p-3 font-semibold"><span>Total</span><span>{money(receipt.totalMinor)}</span></li>
        </ul>
        <Link className="underline" href={base || '/'}>Continue shopping</Link>
      </main>
    );
  }
  if (!cart) return <p className="p-6">{loadError ?? 'Loading…'}</p>;
  if (cart.items.length === 0) return <p className="p-6">Your cart is empty. <Link className="underline" href={base || '/'}>Keep shopping</Link></p>;

  const money = (n: number) => formatMinor(n, cart.currency);
  const shipping = shippingFor(cart.subtotalMinor, { flatMinor: cart.shippingFlatMinor, freeOverMinor: cart.freeShippingOverMinor });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      setReceipt(await shop.checkout({
        email: f.email,
        address: { name: f.name, phone: f.phone, line1: f.line1, line2: f.line2 || undefined, city: f.city, state: f.state, postalCode: f.postalCode || undefined, country: 'NG' },
        paymentMethod: method,
        note: f.note || undefined,
        idempotencyKey,
      }));
    } catch (err) {
      setErrors(err instanceof ShopError ? (err.errors.length ? err.errors : [err.message]) : ['Something went wrong. Please try again']);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto grid max-w-5xl gap-8 p-6 md:grid-cols-[1fr_320px]">
      <form onSubmit={submit} className="space-y-4">
        <h1 className="text-2xl font-semibold">Checkout</h1>
        <label className="block text-sm">Email<input className={input} type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">Full name<input className={input} required value={f.name} onChange={set('name')} autoComplete="name" /></label>
          <label className="block text-sm">Phone<input className={input} type="tel" required value={f.phone} onChange={set('phone')} autoComplete="tel" /></label>
        </div>
        <label className="block text-sm">Address<input className={input} required value={f.line1} onChange={set('line1')} autoComplete="address-line1" /></label>
        <label className="block text-sm">Apartment, landmark (optional)<input className={input} value={f.line2} onChange={set('line2')} /></label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm">City<input className={input} required value={f.city} onChange={set('city')} /></label>
          <label className="block text-sm">State<input className={input} required value={f.state} onChange={set('state')} /></label>
          <label className="block text-sm">Postal code<input className={input} value={f.postalCode} onChange={set('postalCode')} /></label>
        </div>
        <label className="block text-sm">Order note (optional)<textarea className={input} rows={2} value={f.note} onChange={set('note')} /></label>

        <fieldset className="space-y-2 text-sm">
          <legend className="font-medium">Payment</legend>
          {cart.codEnabled && (
            <label className="flex items-center gap-2"><input type="radio" name="pay" checked={method === 'cod'} onChange={() => setMethod('cod')} /> Cash on delivery</label>
          )}
          <label className="flex items-center gap-2"><input type="radio" name="pay" checked={method === 'bank_transfer'} onChange={() => setMethod('bank_transfer')} /> Bank transfer (the store sends you the details)</label>
        </fieldset>

        {errors.length > 0 && (
          <ul role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errors.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}
        <button type="submit" disabled={busy || !cart.canCheckout} className="w-full rounded bg-black px-6 py-3 text-white disabled:opacity-40">
          {busy ? 'Placing order…' : `Place order · ${money(cart.subtotalMinor + shipping)}`}
        </button>
        {!cart.canCheckout && <p className="text-sm text-red-600">Some items need attention. <Link className="underline" href={`${base}/cart`}>Review your cart</Link></p>}
      </form>

      <aside className="h-fit space-y-2 rounded border bg-white p-4 text-sm">
        {cart.items.map((i) => (
          <div key={i.itemId} className="flex justify-between gap-2"><span>{i.productTitle} × {i.quantity}</span><span>{money(i.lineTotalMinor)}</span></div>
        ))}
        <div className="flex justify-between border-t pt-2"><span>Subtotal</span><span>{money(cart.subtotalMinor)}</span></div>
        <div className="flex justify-between"><span>Shipping</span><span>{shipping === 0 ? 'Free' : money(shipping)}</span></div>
        <div className="flex justify-between font-semibold"><span>Total</span><span>{money(cart.subtotalMinor + shipping)}</span></div>
      </aside>
    </main>
  );
}
