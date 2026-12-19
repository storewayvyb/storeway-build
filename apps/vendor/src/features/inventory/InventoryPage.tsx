'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { inventory } from '@storeway/api-client';
import { cls, Loading, Pager } from '../common/ui';
import { useAsync } from '../common/useAsync';
import { AdjustForm } from '../products/ProductDetailView';
import { useCan, useStore } from '../shell/store-context';

const LIMIT = 25;
const LOW_STOCK = 5;

export function InventoryPage() {
  const store = useStore();
  const canAdjust = useCan('inventory:write');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const rows = useAsync(() => inventory.overview(store.id, { page, limit: LIMIT, q: applied }), [store.id, page, applied]);
  const moves = useAsync(() => inventory.movements(store.id, { limit: 15 }), [store.id]);

  const search = (e: FormEvent) => { e.preventDefault(); setPage(1); setApplied(q); };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Inventory</h1>
      <form onSubmit={search} className="flex gap-2">
        <input className={cls.input} placeholder="Search by product, variant or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className={cls.btn}>Search</button>
      </form>
      {rows.loading && !rows.data && <Loading />}
      {rows.error && <p className="text-red-600">{rows.error}</p>}
      {rows.data && (
        <div className="overflow-x-auto rounded border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50">
              <tr><th className={cls.th}>Product</th><th className={cls.th}>SKU</th><th className={cls.th}>On hand</th><th className={cls.th}>Reserved</th><th className={cls.th}>Available</th><th className={cls.th} /></tr>
            </thead>
            <tbody className="divide-y">
              {rows.data.items.map((r) => (
                <tr key={r.variantId} className="align-top">
                  <td className={cls.td}>
                    <div className="font-medium">{r.productTitle}</div>
                    {r.variantTitle !== 'Default' && <div className="text-xs text-neutral-500">{r.variantTitle}</div>}
                    {open === r.variantId && (
                      <AdjustForm variantId={r.variantId} onDone={() => { setOpen(null); rows.reload(); moves.reload(); }} />
                    )}
                  </td>
                  <td className={cls.td}>{r.sku ?? '—'}</td>
                  <td className={cls.td}>{r.trackInventory ? r.onHand : '—'}</td>
                  <td className={cls.td}>{r.trackInventory ? r.reserved : '—'}</td>
                  <td className={`${cls.td} ${r.trackInventory && r.available <= LOW_STOCK ? 'font-semibold text-red-600' : ''}`}>
                    {r.trackInventory ? r.available : 'Not tracked'}
                  </td>
                  <td className={cls.td}>
                    {canAdjust && r.trackInventory && (
                      <button type="button" className={cls.btn} onClick={() => setOpen(open === r.variantId ? null : r.variantId)}>
                        {open === r.variantId ? 'Close' : 'Adjust'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {rows.data.items.length === 0 && <tr><td className={cls.td} colSpan={6}>No variants found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {rows.data && <Pager page={rows.data.page} limit={rows.data.limit} total={rows.data.total} onPage={setPage} />}

      <section className={cls.card}>
        <h2 className="mb-2 font-semibold">Recent stock changes</h2>
        <ul className="divide-y text-sm">
          {moves.data?.map((m) => (
            <li key={m.id} className="flex items-center justify-between py-1.5">
              <span>{m.reason}{m.note ? ` · ${m.note}` : ''}</span>
              <span className="text-neutral-500">
                <span className={m.delta < 0 ? 'text-red-600' : 'text-green-700'}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span> → {m.onHandAfter} · {new Date(m.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
          {moves.data && moves.data.length === 0 && <li className="py-2 text-neutral-500">No changes yet.</li>}
        </ul>
      </section>
    </div>
  );
}
