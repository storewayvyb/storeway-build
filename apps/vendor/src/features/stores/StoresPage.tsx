'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { stores } from '@storeway/api-client';
import { slugify } from '@storeway/utilities';
import { cls, ErrorList, Field, Loading } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';

export function StoresPage() {
  const { data, error, loading, reload } = useAsync(() => stores.list(), []);
  const [name, setName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const pendingTried = useRef(false);

  // A vendor who had to confirm their email first still gets the store they set up in onboarding.
  useEffect(() => {
    if (!data || data.length > 0 || pendingTried.current) return;
    let pending: { name?: string; subdomain?: string } | null = null;
    try { pending = JSON.parse(localStorage.getItem('sw-pending-store') ?? 'null'); } catch { /* ignore */ }
    if (!pending?.name || !pending.subdomain) return;
    pendingTried.current = true;
    const { name: pName, subdomain: pSub } = pending;
    setBusy(true);
    stores.create({ name: pName, subdomain: pSub })
      .then((st) => { try { localStorage.removeItem('sw-pending-store'); } catch { /* ignore */ } router.replace(`/stores/${st.id}`); })
      .catch((err) => {
        try { localStorage.removeItem('sw-pending-store'); } catch { /* ignore */ }
        setName(pName); setSubdomain(pSub); setTouched(true);
        reportError(err, (m) => setErrors([m]));
        setBusy(false);
      });
  }, [data, router]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      await stores.create({ name, subdomain });
      setName(''); setSubdomain(''); setTouched(false);
      reload();
    } catch (err) {
      reportError(err, (m) => setErrors([m]));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-xl font-semibold">Your stores</h1>
      {loading && <Loading />}
      {busy && !data?.length && <p className="text-sm text-neutral-500">Setting up your store…</p>}
      {error && <p className="text-red-600">{error}</p>}
      <ul className="space-y-2">
        {data?.map((s) => (
          <li key={s.id}>
            <Link href={`/stores/${s.id}/products`} className="flex items-center justify-between rounded border bg-white p-4 hover:border-blue-500">
              <span className="font-medium">{s.name}</span>
              <span className="text-sm text-neutral-500">{s.subdomain} · {s.role}</span>
            </Link>
          </li>
        ))}
        {data && data.length === 0 && <li className="text-sm text-neutral-500">No stores yet. Create your first one below.</li>}
      </ul>

      <form onSubmit={create} className={`${cls.card} space-y-3`}>
        <h2 className="font-semibold">Create a store</h2>
        <Field label="Store name">
          <input className={cls.input} value={name} required onChange={(e) => { setName(e.target.value); if (!touched) setSubdomain(slugify(e.target.value, 30)); }} />
        </Field>
        <Field label="Web address" hint="3 to 30 letters, numbers and dashes">
          <input className={cls.input} value={subdomain} required onChange={(e) => { setTouched(true); setSubdomain(e.target.value.toLowerCase()); }} />
        </Field>
        <ErrorList errors={errors} />
        <button type="submit" className={cls.primary} disabled={busy}>{busy ? 'Creating…' : 'Create store'}</button>
      </form>
    </div>
  );
}
