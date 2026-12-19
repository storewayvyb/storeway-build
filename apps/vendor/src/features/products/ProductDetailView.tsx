'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { inventory, products } from '@storeway/api-client';
import type { ProductDetail, VariantDetail } from '@storeway/api-client';
import { formatMinor, minorToMajor } from '@storeway/utilities';
import { cls, ErrorList, Field, Loading, StatusBadge } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';
import { splitTags, toPatchPayload, variantFields } from './form';

export function ProductDetailView({ productId }: { productId: string }) {
  const store = useStore();
  const { data, error, loading, reload } = useAsync(() => products.get(store.id, productId), [store.id, productId]);
  if (loading && !data) return <Loading />;
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return null;
  return <Editor product={data} reload={reload} />;
}

function Editor({ product, reload }: { product: ProductDetail; reload: () => void }) {
  const store = useStore();
  const router = useRouter();
  const canWrite = useCan('products:write');
  const [title, setTitle] = useState(product.title);
  const [description, setDescription] = useState(product.description ?? '');
  const [vendor, setVendor] = useState(product.vendor ?? '');
  const [status, setStatus] = useState(product.status);
  const [tagsText, setTagsText] = useState(product.tags.join(', '));
  const [images, setImages] = useState(product.images.map((i) => ({ url: i.url, alt: i.alt })));
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const built = toPatchPayload({ title, description, vendor, status, tagsText, images });
    if (!built.ok) return setErrors(built.errors);
    setBusy(true); setErrors([]); setSaved(false);
    try {
      await products.update(store.id, product.id, built.payload);
      setSaved(true);
      reload();
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    if (!window.confirm('Archive this product? It will disappear from the store.')) return;
    try {
      await products.archive(store.id, product.id);
      router.push(`/stores/${store.id}/products`);
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{product.title} <StatusBadge status={product.status} /></h1>
        {canWrite && product.status !== 'archived' && <button type="button" className={cls.danger} onClick={archive}>Archive</button>}
      </div>

      <section className={`${cls.card} space-y-3`}>
        <Field label="Title"><input className={cls.input} disabled={!canWrite} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Description"><textarea className={cls.input} rows={4} disabled={!canWrite} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vendor"><input className={cls.input} disabled={!canWrite} value={vendor} onChange={(e) => setVendor(e.target.value)} /></Field>
          <Field label="Status">
            <select className={cls.input} disabled={!canWrite} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option>
            </select>
          </Field>
        </div>
        <Field label="Tags" hint="Separate with commas">
          <input className={cls.input} disabled={!canWrite} value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
        </Field>
        <p className="text-xs text-neutral-500">Address on your store: /products/{product.handle} · {splitTags(tagsText).length} tag(s)</p>

        <h2 className="pt-2 font-semibold">Images</h2>
        {images.map((img, i) => (
          <div key={i} className="grid grid-cols-[1fr_200px_auto] gap-2">
            <input className={cls.input} disabled={!canWrite} value={img.url} placeholder="https://…" onChange={(e) => setImages(images.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <input className={cls.input} disabled={!canWrite} value={img.alt} placeholder="Describe the image" onChange={(e) => setImages(images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
            {canWrite && <button type="button" className={cls.btn} onClick={() => setImages(images.filter((_, j) => j !== i))}>Remove</button>}
          </div>
        ))}
        {canWrite && <button type="button" className={cls.btn} disabled={images.length >= 20} onClick={() => setImages([...images, { url: '', alt: '' }])}>Add image</button>}

        <ErrorList errors={errors} />
        {canWrite && (
          <div className="flex items-center gap-3">
            <button type="button" className={cls.primary} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
            {saved && <span className="text-sm text-green-700">Saved</span>}
          </div>
        )}
      </section>

      <section className={`${cls.card} space-y-3`}>
        <h2 className="font-semibold">Variants</h2>
        <div className="space-y-3">
          {product.variants.map((v) => (
            <VariantEditor key={v.id} product={product} variant={v} reload={reload} canRemove={product.variants.length > 1} />
          ))}
        </div>
      </section>

      {canWrite && product.options.length > 0 && <AddVariant product={product} reload={reload} />}
    </div>
  );
}

function VariantEditor({ product, variant, reload, canRemove }: { product: ProductDetail; variant: VariantDetail; reload: () => void; canRemove: boolean }) {
  const store = useStore();
  const canWrite = useCan('products:write');
  const canStock = useCan('inventory:write');
  const [price, setPrice] = useState(minorToMajor(variant.priceMinor));
  const [compareAt, setCompareAt] = useState(variant.compareAtPriceMinor === null ? '' : minorToMajor(variant.compareAtPriceMinor));
  const [sku, setSku] = useState(variant.sku ?? '');
  const [track, setTrack] = useState(variant.trackInventory);
  const [backorder, setBackorder] = useState(variant.allowBackorder);
  const [errors, setErrors] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  // pick up server values after a reload
  useEffect(() => {
    setPrice(minorToMajor(variant.priceMinor));
    setCompareAt(variant.compareAtPriceMinor === null ? '' : minorToMajor(variant.compareAtPriceMinor));
    setSku(variant.sku ?? '');
    setTrack(variant.trackInventory);
    setBackorder(variant.allowBackorder);
  }, [variant]);

  const available = variant.stock.reduce((n, s) => n + s.available, 0);
  const onHand = variant.stock.reduce((n, s) => n + s.onHand, 0);

  const save = async () => {
    const f = variantFields({ price, compareAt, sku, trackInventory: track }, variant.title);
    if (!f.ok) return setErrors(f.errors);
    setErrors([]); setNote('');
    try {
      await products.updateVariant(store.id, product.id, variant.id, { ...f.payload, allowBackorder: backorder });
      setNote('Saved');
      reload();
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the variant "${variant.title}"?`)) return;
    try { await products.removeVariant(store.id, product.id, variant.id); reload(); } catch (e) { reportError(e, (m) => setErrors([m])); }
  };

  return (
    <div className="rounded border p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="font-medium">{variant.title} <span className="text-sm font-normal text-neutral-500">{formatMinor(variant.priceMinor, store.currency)}</span></div>
        <div className="text-sm text-neutral-600">
          {variant.trackInventory ? `${available} available · ${onHand} on hand` : 'Stock not tracked'}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <Field label={`Price (${store.currency})`}><input className={cls.input} disabled={!canWrite} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="Compare-at"><input className={cls.input} disabled={!canWrite} value={compareAt} onChange={(e) => setCompareAt(e.target.value)} /></Field>
        <Field label="SKU"><input className={cls.input} disabled={!canWrite} value={sku} onChange={(e) => setSku(e.target.value)} /></Field>
        <div className="space-y-1 pt-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" disabled={!canWrite} checked={track} onChange={(e) => setTrack(e.target.checked)} /> Track stock</label>
          <label className="flex items-center gap-2"><input type="checkbox" disabled={!canWrite} checked={backorder} onChange={(e) => setBackorder(e.target.checked)} /> Allow backorders</label>
        </div>
      </div>
      <ErrorList errors={errors} />
      <div className="mt-2 flex items-center gap-2">
        {canWrite && <button type="button" className={cls.primary} onClick={save}>Save variant</button>}
        {canStock && variant.trackInventory && <button type="button" className={cls.btn} onClick={() => setAdjusting((a) => !a)}>Adjust stock</button>}
        {canWrite && canRemove && <button type="button" className={cls.danger} onClick={remove}>Delete</button>}
        {note && <span className="text-sm text-green-700">{note}</span>}
      </div>
      {adjusting && <AdjustForm variantId={variant.id} onDone={() => { setAdjusting(false); reload(); }} />}
    </div>
  );
}

export function AdjustForm({ variantId, onDone }: { variantId: string; onDone: () => void }) {
  const store = useStore();
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('received');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // one key per opened form: pressing the button twice cannot apply the change twice
  const [key] = useState(() => crypto.randomUUID());

  const submit = async () => {
    const n = Number(delta);
    if (!Number.isInteger(n) || n === 0) return setErrors(['Enter a whole number, e.g. 10 to add or -3 to remove']);
    setBusy(true); setErrors([]);
    try {
      await inventory.adjust(store.id, variantId, { delta: n, reason, note: note.trim() || undefined, idempotencyKey: key });
      onDone();
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 grid grid-cols-[100px_160px_1fr_auto] items-end gap-2 rounded bg-neutral-50 p-3">
      <Field label="Change by"><input className={cls.input} inputMode="numeric" placeholder="+10 or -3" value={delta} onChange={(e) => setDelta(e.target.value)} /></Field>
      <Field label="Reason">
        <select className={cls.input} value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="received">Stock received</option><option value="returned">Customer return</option>
          <option value="damaged">Damaged or lost</option><option value="adjustment">Recount</option><option value="correction">Correction</option>
        </select>
      </Field>
      <Field label="Note"><input className={cls.input} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <button type="button" className={cls.primary} disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Apply'}</button>
      <div className="col-span-4"><ErrorList errors={errors} /></div>
    </div>
  );
}

function AddVariant({ product, reload }: { product: ProductDetail; reload: () => void }) {
  const store = useStore();
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [price, setPrice] = useState('');
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const submit = async () => {
    const f = variantFields({ price, compareAt: '', sku, trackInventory: true }, 'New variant');
    if (!f.ok) return setErrors(f.errors);
    if (product.options.some((o) => !picked[o.name])) return setErrors(['Choose a value for every option']);
    const initialStock = stock.trim() ? Number(stock) : 0;
    if (!Number.isInteger(initialStock) || initialStock < 0) return setErrors(['Stock must be a whole number']);
    setErrors([]);
    try {
      await products.addVariant(store.id, product.id, {
        optionValues: picked, priceMinor: f.payload.priceMinor, ...(f.payload.sku ? { sku: f.payload.sku } : {}), initialStock,
      });
      setPicked({}); setPrice(''); setSku(''); setStock('');
      reload();
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    }
  };

  return (
    <section className={`${cls.card} space-y-3`}>
      <h2 className="font-semibold">Add a variant</h2>
      <div className="grid grid-cols-3 gap-3">
        {product.options.map((o) => (
          <Field key={o.name} label={o.name}>
            <select className={cls.input} value={picked[o.name] ?? ''} onChange={(e) => setPicked({ ...picked, [o.name]: e.target.value })}>
              <option value="">Choose…</option>
              {o.values.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </Field>
        ))}
        <Field label={`Price (${store.currency})`}><input className={cls.input} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="SKU"><input className={cls.input} value={sku} onChange={(e) => setSku(e.target.value)} /></Field>
        <Field label="Starting stock"><input className={cls.input} value={stock} onChange={(e) => setStock(e.target.value)} /></Field>
      </div>
      <ErrorList errors={errors} />
      <button type="button" className={cls.primary} onClick={submit}>Add variant</button>
    </section>
  );
}
