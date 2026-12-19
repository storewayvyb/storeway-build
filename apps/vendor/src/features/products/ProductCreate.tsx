'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { products } from '@storeway/api-client';
import { cls, ErrorList, Field } from '../common/ui';
import { reportError } from '../common/useAsync';
import { useStore } from '../shell/store-context';
import { emptyForm, syncVariants, toCreatePayload } from './form';
import type { OptionRow, ProductForm, VariantRow } from './form';

export function ProductCreate() {
  const store = useStore();
  const router = useRouter();
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setOptions = (options: OptionRow[]) =>
    setForm((f) => {
      const next = { ...f, options };
      return { ...next, variants: syncVariants(next) };
    });
  const setVariant = (i: number, patch: Partial<VariantRow>) =>
    setForm((f) => ({ ...f, variants: f.variants.map((v, idx) => (idx === i ? { ...v, ...patch } : v)) }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const built = toCreatePayload(form);
    if (!built.ok) return setErrors(built.errors);
    setBusy(true);
    setErrors([]);
    try {
      const created = await products.create(store.id, built.payload);
      router.push(`/stores/${store.id}/products/${created.id}`);
    } catch (err) {
      reportError(err, (m) => setErrors([m]));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold">Add product</h1>

      <section className={`${cls.card} space-y-3`}>
        <Field label="Title"><input className={cls.input} value={form.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Description" hint="Plain text">
          <textarea className={cls.input} rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vendor"><input className={cls.input} value={form.vendor} onChange={(e) => set('vendor', e.target.value)} /></Field>
          <Field label="Status">
            <select className={cls.input} value={form.status} onChange={(e) => set('status', e.target.value as 'draft' | 'active')}>
              <option value="draft">Draft (hidden from the store)</option>
              <option value="active">Active (visible)</option>
            </select>
          </Field>
        </div>
        <Field label="Tags" hint="Separate with commas"><input className={cls.input} value={form.tagsText} onChange={(e) => set('tagsText', e.target.value)} /></Field>
      </section>

      <section className={`${cls.card} space-y-3`}>
        <h2 className="font-semibold">Images</h2>
        {form.images.map((img, i) => (
          <div key={i} className="grid grid-cols-[1fr_200px_auto] gap-2">
            <input className={cls.input} placeholder="https://… image address" value={img.url} onChange={(e) => set('images', form.images.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <input className={cls.input} placeholder="Describe the image" value={img.alt} onChange={(e) => set('images', form.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
            <button type="button" className={cls.btn} onClick={() => set('images', form.images.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" className={cls.btn} disabled={form.images.length >= 20} onClick={() => set('images', [...form.images, { url: '', alt: '' }])}>Add image</button>
      </section>

      <section className={`${cls.card} space-y-3`}>
        <h2 className="font-semibold">Options</h2>
        <p className="text-sm text-neutral-500">Add options like Size or Colour if the product comes in different versions. Options cannot be changed after the product is created.</p>
        {form.options.map((o, i) => (
          <div key={i} className="grid grid-cols-[180px_1fr_auto] gap-2">
            <input className={cls.input} placeholder="Name, e.g. Size" value={o.name} onChange={(e) => setOptions(form.options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input className={cls.input} placeholder="Values, separated by commas: S, M, L" value={o.valuesText} onChange={(e) => setOptions(form.options.map((x, j) => (j === i ? { ...x, valuesText: e.target.value } : x)))} />
            <button type="button" className={cls.btn} onClick={() => setOptions(form.options.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        {form.options.length < 3 && (
          <button type="button" className={cls.btn} onClick={() => setOptions([...form.options, { name: '', valuesText: '' }])}>Add option</button>
        )}
      </section>

      <section className={`${cls.card} space-y-3`}>
        <h2 className="font-semibold">Variants, prices and stock</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr><th className={cls.th}>Variant</th><th className={cls.th}>Price ({store.currency})</th><th className={cls.th}>Compare-at</th><th className={cls.th}>SKU</th><th className={cls.th}>Stock</th><th className={cls.th}>Track</th></tr></thead>
            <tbody className="divide-y">
              {form.variants.map((v, i) => (
                <tr key={v.key}>
                  <td className={cls.td}>{v.title}</td>
                  <td className={cls.td}><input className={cls.input} inputMode="decimal" value={v.price} onChange={(e) => setVariant(i, { price: e.target.value })} /></td>
                  <td className={cls.td}><input className={cls.input} inputMode="decimal" value={v.compareAt} onChange={(e) => setVariant(i, { compareAt: e.target.value })} /></td>
                  <td className={cls.td}><input className={cls.input} value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} /></td>
                  <td className={cls.td}><input className={cls.input} inputMode="numeric" value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} /></td>
                  <td className={cls.td}><input type="checkbox" checked={v.trackInventory} onChange={(e) => setVariant(i, { trackInventory: e.target.checked })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ErrorList errors={errors} />
      <div className="flex gap-2">
        <button type="submit" className={cls.primary} disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
        <button type="button" className={cls.btn} onClick={() => router.push(`/stores/${store.id}/products`)}>Cancel</button>
      </div>
    </form>
  );
}
