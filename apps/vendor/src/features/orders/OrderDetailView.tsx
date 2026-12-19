'use client';

import Link from 'next/link';
import { useState } from 'react';
import { orders } from '@storeway/api-client';
import type { OrderDetail } from '@storeway/api-client';
import { formatMinor } from '@storeway/utilities';
import { cls, ErrorList, Loading, StatusBadge } from '../common/ui';
import { reportError, useAsync } from '../common/useAsync';
import { useCan, useStore } from '../shell/store-context';

const EVENT_TEXT: Record<string, string> = {
  created: 'Order placed', confirmed: 'Order confirmed', paid: 'Marked as paid', fulfilled: 'Marked as shipped',
  delivered: 'Marked as delivered', cancelled: 'Order cancelled', expired: 'Order expired (not paid in time)',
};

export function OrderDetailView({ orderId }: { orderId: string }) {
  const store = useStore();
  const { data, error, loading, reload } = useAsync(() => orders.get(store.id, orderId), [store.id, orderId]);
  if (loading && !data) return <Loading />;
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return null;
  return <Detail order={data} reload={reload} />;
}

function Detail({ order, reload }: { order: OrderDetail; reload: () => void }) {
  const store = useStore();
  const canWrite = useCan('orders:write');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const money = (n: number) => formatMinor(n, order.currency);
  const a = order.shippingAddress;

  const run = async (fn: () => Promise<unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true); setErrors([]);
    try { await fn(); reload(); } catch (e) { reportError(e, (m) => setErrors([m])); } finally { setBusy(false); }
  };

  const open = !['cancelled', 'expired'].includes(order.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Order #{order.number} <StatusBadge status={order.status} /> <StatusBadge status={order.paymentStatus} /></h1>
        <Link href={`/stores/${store.id}/orders`} className="text-sm text-blue-700">All orders</Link>
      </div>

      {canWrite && open && (
        <div className="flex flex-wrap gap-2">
          {order.paymentStatus === 'unpaid' && <button type="button" className={cls.primary} disabled={busy} onClick={() => run(() => orders.markPaid(store.id, order.id))}>
            {order.status === 'pending_payment' ? 'Mark as paid and confirm' : 'Mark as paid'}
          </button>}
          {order.status === 'confirmed' && <button type="button" className={cls.btn} disabled={busy} onClick={() => run(() => orders.fulfill(store.id, order.id))}>Mark as shipped</button>}
          {order.status === 'fulfilled' && <button type="button" className={cls.btn} disabled={busy} onClick={() => run(() => orders.deliver(store.id, order.id))}>
            {order.paymentMethod === 'cod' ? 'Delivered, cash collected' : 'Mark as delivered'}
          </button>}
          {['pending_payment', 'confirmed'].includes(order.status) && (
            <button type="button" className={cls.danger} disabled={busy} onClick={() => run(() => orders.cancel(store.id, order.id), order.status === 'confirmed' ? 'Cancel this order? The items go back into stock.' : 'Cancel this order?')}>Cancel order</button>
          )}
        </div>
      )}
      <ErrorList errors={errors} />

      <section className={cls.card}>
        <h2 className="mb-2 font-semibold">Items</h2>
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {order.items.map((i) => (
              <tr key={i.id}>
                <td className={cls.td}>
                  <div className="font-medium">{i.title}</div>
                  {i.variantTitle !== 'Default' && <div className="text-xs text-neutral-500">{i.variantTitle}</div>}
                  {i.sku && <div className="text-xs text-neutral-400">SKU {i.sku}</div>}
                </td>
                <td className={cls.td}>{money(i.unitPriceMinor)} × {i.quantity}</td>
                <td className={`${cls.td} text-right`}>{money(i.lineTotalMinor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-3 space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(order.subtotalMinor)}</dd></div>
          <div className="flex justify-between"><dt>Shipping</dt><dd>{money(order.shippingMinor)}</dd></div>
          <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(order.totalMinor)}</dd></div>
        </dl>
      </section>

      <div className="grid grid-cols-2 gap-4">
        <section className={cls.card}>
          <h2 className="mb-2 font-semibold">Customer</h2>
          <p className="text-sm">{a.name}<br />{order.email}<br />{order.phone}</p>
          <h3 className="mb-1 mt-3 text-xs font-semibold uppercase text-neutral-500">Ship to</h3>
          <p className="text-sm">{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state}{a.postalCode ? ` ${a.postalCode}` : ''}<br />{a.country}</p>
          {order.note && <p className="mt-3 rounded bg-amber-50 p-2 text-sm">Note: {order.note}</p>}
        </section>
        <section className={cls.card}>
          <h2 className="mb-2 font-semibold">Timeline</h2>
          <ul className="space-y-2 text-sm">
            {order.events.map((e) => (
              <li key={e.id}>
                {EVENT_TEXT[e.type] ?? e.type}
                {e.type === 'cancelled' && typeof e.detail?.reason === 'string' ? ` (${e.detail.reason})` : ''}
                {e.detail?.stockCommitFailed ? ' (stock needs a manual check)' : ''}
                <div className="text-xs text-neutral-500">{new Date(e.createdAt).toLocaleString()}</div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
