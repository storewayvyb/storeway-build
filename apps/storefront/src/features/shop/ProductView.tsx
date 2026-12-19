'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useShopBase } from './ShopBase';
import { createShop, ShopError } from '@storeway/api-client';
import type { ShopProduct } from '@storeway/api-client';

export function ProductView({ tenant, product }: { tenant: string; product: ShopProduct }) {
  const base = useShopBase();
  const shop = useMemo(() => createShop(tenant), [tenant]);
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(product.options.map((o) => [o.name, product.variants.find((v) => v.available)?.optionValues[o.name] ?? o.values[0]])),
  );
  const [image, setImage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const variant = product.variants.find((v) => product.options.every((o) => v.optionValues[o.name] === picked[o.name])) ?? null;

  const add = async () => {
    if (!variant) return;
    setBusy(true);
    setMessage(null);
    try {
      await shop.add(variant.id, 1);
      setMessage({ text: 'Added to your cart', ok: true });
    } catch (e) {
      setMessage({ text: e instanceof ShopError ? e.message : 'Could not add to cart. Please try again', ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto grid max-w-5xl gap-8 p-6 md:grid-cols-2">
      <div>
        {product.images[image] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.images[image].url} alt={product.images[image].alt || product.title} className="w-full rounded object-cover" />
        ) : (
          <div className="aspect-square w-full rounded bg-neutral-200" />
        )}
        {product.images.length > 1 && (
          <div className="mt-2 flex gap-2">
            {product.images.map((img, i) => (
              <button key={img.url} type="button" onClick={() => setImage(i)} className={`h-16 w-16 overflow-hidden rounded border-2 ${i === image ? 'border-black' : 'border-transparent'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {product.vendor && <p className="text-sm uppercase tracking-wide text-neutral-500">{product.vendor}</p>}
        <h1 className="text-3xl font-semibold">{product.title}</h1>
        {variant && (
          <p className="text-xl">
            {variant.price}
            {variant.compareAtPriceMinor !== null && <span className="ml-2 text-sm text-neutral-500 line-through">compare-at price</span>}
          </p>
        )}
        {product.options.map((o) => (
          <div key={o.name}>
            <div className="mb-1 text-sm font-medium">{o.name}</div>
            <div className="flex flex-wrap gap-2">
              {o.values.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setPicked({ ...picked, [o.name]: val })}
                  className={`rounded border px-3 py-1.5 text-sm ${picked[o.name] === val ? 'border-black bg-black text-white' : 'bg-white'}`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={add}
          disabled={busy || !variant || !variant.available}
          className="w-full rounded bg-black px-6 py-3 text-white disabled:opacity-40"
        >
          {!variant ? 'Unavailable' : !variant.available ? 'Sold out' : busy ? 'Adding…' : 'Add to cart'}
        </button>
        {message && (
          <p role="status" className={message.ok ? 'text-green-700' : 'text-red-600'}>
            {message.text} {message.ok && <Link className="underline" href={`${base}/cart`}>View cart</Link>}
          </p>
        )}
        {product.description && <p className="whitespace-pre-line text-neutral-700">{product.description}</p>}
      </div>
    </main>
  );
}
