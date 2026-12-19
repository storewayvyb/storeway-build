'use client';

import { useEffect, useState } from 'react';
import { settings } from '@storeway/api-client';
import { minorToMajor, parseMajorToMinor } from '@storeway/utilities';
import { cls, ErrorList, Field, Loading } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';

export function CheckoutSettingsView() {
  const store = useStore();
  const canWrite = useCan('settings:write');
  const { data, error, loading } = useAsync(() => settings.checkout(store.id), [store.id]);
  const [flat, setFlat] = useState('');
  const [freeOver, setFreeOver] = useState('');
  const [cod, setCod] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!data) return;
    setFlat(minorToMajor(data.shippingFlatMinor));
    setFreeOver(data.freeShippingOverMinor === null ? '' : minorToMajor(data.freeShippingOverMinor));
    setCod(data.codEnabled);
  }, [data]);

  if (loading && !data) return <Loading />;
  if (error) return <p className="text-red-600">{error}</p>;

  const save = async () => {
    const shippingFlatMinor = flat.trim() ? parseMajorToMinor(flat) : 0;
    const freeShippingOverMinor = freeOver.trim() ? parseMajorToMinor(freeOver) : null;
    const problems: string[] = [];
    if (shippingFlatMinor === null) problems.push('Enter the shipping fee like 1500 or 1500.50');
    if (freeOver.trim() && freeShippingOverMinor === null) problems.push('Enter the free-shipping amount like 20000');
    if (problems.length) return setErrors(problems);
    setErrors([]); setSaved(false);
    try {
      await settings.updateCheckout(store.id, { shippingFlatMinor: shippingFlatMinor!, freeShippingOverMinor, codEnabled: cod });
      setSaved(true);
    } catch (e) {
      reportError(e, (m) => setErrors([m]));
    }
  };

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-xl font-semibold">Checkout settings</h1>
      <section className={`${cls.card} space-y-3`}>
        <Field label={`Shipping fee (${store.currency})`} hint="One flat fee for every order. Enter 0 for free shipping.">
          <input className={cls.input} disabled={!canWrite} value={flat} onChange={(e) => setFlat(e.target.value)} />
        </Field>
        <Field label="Free shipping on orders over" hint="Leave empty to always charge the fee">
          <input className={cls.input} disabled={!canWrite} value={freeOver} onChange={(e) => setFreeOver(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={!canWrite} checked={cod} onChange={(e) => setCod(e.target.checked)} /> Offer cash on delivery
        </label>
        <p className="text-xs text-neutral-500">Bank transfer is always offered. You mark those orders as paid yourself. Card payments come later.</p>
        <ErrorList errors={errors} />
        {canWrite && (
          <div className="flex items-center gap-3">
            <button type="button" className={cls.primary} onClick={save}>Save</button>
            {saved && <span className="text-sm text-green-700">Saved</span>}
          </div>
        )}
      </section>
    </div>
  );
}
