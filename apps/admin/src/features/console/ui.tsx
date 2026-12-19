'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

const TONE: Record<string, string> = {
  Active: '', Success: '', Resolved: '', Info: 'info', Connected: '', Low: 'mute', Ended: 'mute', Inactive: 'mute',
  Pending: 'warn', Warning: 'warn', Medium: 'warn', 'In progress': 'info', Scheduled: 'info', Open: 'warn',
  Suspended: 'bad', Failed: 'bad', Blocked: 'bad', Critical: 'bad', High: 'bad', Refunded: 'info',
  Premium: 'warn', Business: 'info', Basic: 'mute',
};
export const Pill = ({ children }: { children: string }) => <span className={`ad-pill ${TONE[children] ?? ''}`}>{children}</span>;

export function Avatar({ name, c = ['#0f9d58', '#0b3d24'], size = 40 }: { name: string; c?: string[]; size?: number }) {
  const ini = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return <span className="ad-av" style={{ width: size, height: size, fontSize: size * 0.34, ['--c1' as string]: c[0], ['--c2' as string]: c[1] }}>{ini}</span>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return <div className="ad-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="acts">{children}</div>}</div>;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="ad-sw" onClick={() => onChange(!on)} />;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  return <div className="ad-seg" role="tablist">{options.map((o) => <button key={o} role="tab" aria-selected={o === value} className={o === value ? 'on' : ''} onClick={() => onChange(o)}>{o}</button>)}</div>;
}

export function IconBubble({ icon, c, size = 56 }: { icon: IconName; c: string[]; size?: number }) {
  return <span className="ad-ic" style={{ width: size, height: size, ['--c1' as string]: c[0], ['--c2' as string]: c[1] }}><Icon n={icon} size={size * 0.46} /></span>;
}

export type Col<T> = { label: string; render: (r: T) => ReactNode; sort?: (r: T) => string | number };
export function DataTable<T>({ rows, cols, text, filter, empty = 'Nothing found', onRow }: {
  rows: T[]; cols: Col<T>[]; text: (r: T) => string;
  filter?: { label: string; options: string[]; get: (r: T) => string }; empty?: string; onRow?: (r: T) => void;
}) {
  const [q, setQ] = useState('');
  const [f, setF] = useState('All');
  const [sort, setSort] = useState<{ i: number; dir: 1 | -1 } | null>(null);
  const out = useMemo(() => {
    let r = rows.filter((x) => text(x).toLowerCase().includes(q.toLowerCase()) && (f === 'All' || !filter || filter.get(x) === f));
    if (sort && cols[sort.i].sort) { const g = cols[sort.i].sort!; r = [...r].sort((a, b) => (g(a) > g(b) ? 1 : -1) * sort.dir); }
    return r;
  }, [rows, q, f, sort, cols, text, filter]);
  return (
    <>
      <div className="ad-tb">
        <input className="ad-in" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search table" />
        {filter && <div className="ad-seg">{['All', ...filter.options].map((o) => <button key={o} className={f === o ? 'on' : ''} onClick={() => setF(o)}>{o}</button>)}</div>}
        <small style={{ marginLeft: 'auto', color: 'var(--mut)' }}>{out.length} result{out.length === 1 ? '' : 's'}</small>
      </div>
      <div className="ad-tw">
        <table>
          <thead><tr>{cols.map((c, i) => (
            <th key={c.label} className={c.sort ? 'sort' : ''} onClick={() => c.sort && setSort(sort?.i === i ? { i, dir: (-sort.dir) as 1 | -1 } : { i, dir: 1 })}>
              {c.label}{sort?.i === i ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
            </th>))}</tr></thead>
          <tbody>{out.map((r, k) => <tr key={k} onClick={() => onRow?.(r)} style={onRow ? { cursor: 'pointer' } : undefined}>{cols.map((c) => <td key={c.label}>{c.render(r)}</td>)}</tr>)}</tbody>
        </table>
        {!out.length && <div className="ad-empty">{empty}</div>}
      </div>
    </>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const show = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 2200); };
  return { node: msg ? <div className="ad-toast" role="status">✓ {msg}</div> : null, show };
}

export const Card = ({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) => <section id={id} className={`ad-glass ad-card ${className}`}>{children}</section>;
