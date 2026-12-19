'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { products } from '@storeway/api-client';
import { formatMinor } from '@storeway/utilities';
import { cls, Loading, Pager, StatusBadge } from '../common/ui';
import { useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';

const LIMIT = 20;

export function ProductsList() {
  const store = useStore();
  const canWrite = useCan('products:write');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, loading } = useAsync(
    () => products.list(store.id, { page, limit: LIMIT, q: applied, status }),
    [store.id, page, applied, status],
  );

  const price = (min: number | null, max: number | null) =>
    min === null || max === null ? '' : min === max ? formatMinor(min, store.currency) : `${formatMinor(min, store.currency)} – ${formatMinor(max, store.currency)}`;

  const search = (e: FormEvent) => { e.preventDefault(); setPage(1); setApplied(q); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Products</h1>
        {canWrite && <Link href={`/stores/${store.id}/products/new`} className={cls.primary}>Add product</Link>}
      </div>
      <form onSubmit={search} className="flex gap-2">
        <input className={cls.input} placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${cls.input} max-w-40`} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <button type="submit" className={cls.btn}>Search</button>
      </form>
      {loading && <Loading />}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <div className="overflow-x-auto rounded border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50">
              <tr><th className={cls.th}>Product</th><th className={cls.th}>Status</th><th className={cls.th}>Variants</th><th className={cls.th}>Price</th></tr>
            </thead>
            <tbody className="divide-y">
              {data.items.map((p) => (
                <tr key={p.id} className="hover:bg-neutral-50">
                  <td className={cls.td}>
                    <Link href={`/stores/${store.id}/products/${p.id}`} className="flex items-center gap-3">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.image} alt="" className="h-10 w-10 rounded object-cover" />
                      ) : (
                        <span className="h-10 w-10 rounded bg-neutral-200" />
                      )}
                      <span className="font-medium text-blue-700">{p.title}</span>
                    </Link>
                  </td>
                  <td className={cls.td}><StatusBadge status={p.status} /></td>
                  <td className={cls.td}>{p.variantCount}</td>
                  <td className={cls.td}>{price(p.minPriceMinor, p.maxPriceMinor)}</td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td className={cls.td} colSpan={4}>No products found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={setPage} />}
    </div>
  );
}
