'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { orders } from '@storeway/api-client';
import { formatMinor } from '@storeway/utilities';
import { cls, Loading, Pager, StatusBadge } from '../common/ui';
import { useAsync } from '../common/useAsync';
import { useStore } from '../shell/store-context';

const LIMIT = 20;

export function OrdersList() {
  const store = useStore();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, loading } = useAsync(
    () => orders.list(store.id, { page, limit: LIMIT, q: applied, status }),
    [store.id, page, applied, status],
  );
  const search = (e: FormEvent) => { e.preventDefault(); setPage(1); setApplied(q); };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Orders</h1>
      <form onSubmit={search} className="flex gap-2">
        <input className={cls.input} placeholder="Order number or customer email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${cls.input} max-w-48`} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All orders</option>
          <option value="pending_payment">Awaiting payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="fulfilled">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="expired">Expired</option>
        </select>
        <button type="submit" className={cls.btn}>Search</button>
      </form>
      {loading && <Loading />}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <div className="overflow-x-auto rounded border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50">
              <tr><th className={cls.th}>Order</th><th className={cls.th}>Date</th><th className={cls.th}>Customer</th><th className={cls.th}>Status</th><th className={cls.th}>Payment</th><th className={cls.th}>Total</th></tr>
            </thead>
            <tbody className="divide-y">
              {data.items.map((o) => (
                <tr key={o.id} className="hover:bg-neutral-50">
                  <td className={cls.td}><Link className="font-medium text-blue-700" href={`/stores/${store.id}/orders/${o.id}`}>#{o.number}</Link></td>
                  <td className={cls.td}>{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td className={cls.td}>{o.email}</td>
                  <td className={cls.td}><StatusBadge status={o.status} /></td>
                  <td className={cls.td}><StatusBadge status={o.paymentStatus} /> <span className="text-xs text-neutral-500">{o.paymentMethod === 'cod' ? 'cash on delivery' : o.paymentMethod.replace('_', ' ')}</span></td>
                  <td className={cls.td}>{formatMinor(o.totalMinor, o.currency)}</td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td className={cls.td} colSpan={6}>No orders yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={data.page} limit={data.limit} total={data.total} onPage={setPage} />}
    </div>
  );
}
