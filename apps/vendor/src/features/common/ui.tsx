import type { ReactNode } from 'react';

export const cls = {
  input: 'w-full rounded border border-neutral-300 bg-white px-2 py-1.5 text-sm',
  btn: 'rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm hover:bg-neutral-50 disabled:opacity-50',
  primary: 'rounded bg-blue-600 px-4 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50',
  danger: 'rounded border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50',
  card: 'rounded border bg-white p-4',
  th: 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-neutral-500',
  td: 'px-3 py-2 align-middle',
};

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-neutral-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

export function ErrorList({ errors }: { errors: string[] }) {
  if (!errors.length) return null;
  return (
    <ul role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {errors.map((e) => <li key={e}>{e}</li>)}
    </ul>
  );
}

const BADGE: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  draft: 'bg-neutral-200 text-neutral-700',
  archived: 'bg-amber-100 text-amber-800',
  pending_payment: 'bg-amber-100 text-amber-800',
  unpaid: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  fulfilled: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-green-100 text-green-800',
  paid: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  expired: 'bg-neutral-200 text-neutral-600',
  pending: 'bg-amber-100 text-amber-800',
  verified: 'bg-blue-100 text-blue-800',
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded px-2 py-0.5 text-xs ${BADGE[status] ?? BADGE.draft}`}>{status.replace('_', ' ')}</span>;
}

export function Pager({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="flex items-center justify-between pt-3 text-sm text-neutral-600">
      <span>{total} total</span>
      <span className="flex items-center gap-2">
        <button type="button" className={cls.btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        Page {page} of {pages}
        <button type="button" className={cls.btn} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </span>
    </div>
  );
}

export const Loading = () => <p className="p-4 text-sm text-neutral-500">Loading…</p>;
