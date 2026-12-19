'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from './Icon';
import { AreaChart } from './charts';
import { CAMPAIGNS, COUNTRIES, COUPONS, CUSTOMERS, EXPORTS, INTEGRATIONS, LOGS, PLANS, REPORTS, STORES, TICKETS, TXNS, naira, revenueSeries, short, type Range } from './data';
import { Avatar, Card, DataTable, IconBubble, PageHead, Pill, Seg, Toggle, useToast } from './ui';

const Kpi = ({ v, l, note }: { v: string; l: string; note?: string }) => (
  <div className="ad-glass ad-card"><div className="ad-big" style={{ fontSize: 28 }}>{v}</div><div style={{ color: 'var(--mut)' }}>{l}</div>{note && <small style={{ color: 'var(--g)', fontWeight: 700 }}>{note}</small>}</div>
);

/* ---------- Tenants / Stores ---------- */
export function MerchantsView() {
  const [rows, setRows] = useState(STORES);
  const [sel, setSel] = useState<(typeof STORES)[number] | null>(null);
  const t = useToast();
  const setStatus = (id: string, status: string) => {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, status } : x)));
    setSel((s) => (s && s.id === id ? { ...s, status } : s));
    t.show(`Store ${status === 'Suspended' ? 'suspended' : 'is now ' + status.toLowerCase()}`);
  };
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  return (
    <>
      <PageHead title="Tenants / Stores" sub={`${rows.length} stores on the platform`}><button className="ad-btn ad-ghost" onClick={() => t.show('Export started')}><Icon n="download" size={18} />Export</button><button className="ad-btn ad-gold" onClick={() => t.show('Invite link copied')}><Icon n="plus" size={18} />Invite merchant</button></PageHead>
      <div className="ad-g4"><Kpi v={String(rows.length)} l="Total stores" /><Kpi v={String(count('Active'))} l="Active" /><Kpi v={String(count('Pending'))} l="Awaiting approval" /><Kpi v={String(count('Suspended'))} l="Suspended" /></div>
      <Card>
        <DataTable rows={rows} onRow={setSel} text={(r) => `${r.name} ${r.owner} ${r.city} ${r.id}`}
          filter={{ label: 'Status', options: ['Active', 'Pending', 'Suspended'], get: (r) => r.status }}
          cols={[
            { label: 'Store', sort: (r) => r.name, render: (r) => <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar name={r.name} c={r.c} size={36} /><span><b>{r.name}</b><br /><small style={{ color: 'var(--mut)' }}>{r.id}</small></span></span> },
            { label: 'Owner', render: (r) => r.owner }, { label: 'City', render: (r) => r.city },
            { label: 'Plan', render: (r) => <Pill>{r.plan}</Pill> }, { label: 'Orders', sort: (r) => r.orders, render: (r) => r.orders },
            { label: 'Revenue', sort: (r) => r.revenue, render: (r) => <b>{naira(r.revenue)}</b> }, { label: 'Status', render: (r) => <Pill>{r.status}</Pill> },
          ]} />
      </Card>
      {sel && (
        <div className="ad-pal" onMouseDown={(e) => e.target === e.currentTarget && setSel(null)} role="dialog" aria-modal="true" aria-label={sel.name}>
          <div className="ad-glass ad-pbox ad-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}><Avatar name={sel.name} c={sel.c} size={54} /><div><h3 style={{ fontSize: 20 }}>{sel.name}</h3><small style={{ color: 'var(--mut)' }}>{sel.id} · joined {sel.joined}</small></div><button style={{ marginLeft: 'auto' }} aria-label="Close" onClick={() => setSel(null)}><Icon n="x" /></button></div>
            <div className="ad-fg" style={{ marginBottom: 16 }}>
              {[['Owner', sel.owner], ['City', sel.city], ['Plan', sel.plan], ['Orders', String(sel.orders)], ['Revenue', naira(sel.revenue)], ['Status', sel.status]].map(([a, b]) => <div key={a}><small style={{ color: 'var(--mut)' }}>{a}</small><div><b>{b}</b></div></div>)}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {sel.status === 'Pending' && <button className="ad-btn ad-green" onClick={() => setStatus(sel.id, 'Active')}>Approve store</button>}
              {sel.status === 'Active' && <button className="ad-btn ad-ghost" onClick={() => setStatus(sel.id, 'Suspended')}>Suspend</button>}
              {sel.status === 'Suspended' && <button className="ad-btn ad-green" onClick={() => setStatus(sel.id, 'Active')}>Reinstate</button>}
              <Link href="/support-tickets" className="ad-btn ad-ghost">View tickets</Link>
            </div>
          </div>
        </div>
      )}
      {t.node}
    </>
  );
}

/* ---------- Subscriptions ---------- */
const PERKS: Record<string, string[]> = { Basic: ['100 products', '1 staff account', 'Paystack and Flutterwave', 'Free subdomain'], Business: ['2,000 products', '5 staff accounts', 'Custom domain', 'Abandoned cart recovery'], Premium: ['Unlimited products', '20 staff accounts', 'WhatsApp selling', 'Priority support'] };
export function SubscriptionsView() {
  const mrr = PLANS.reduce((a, p) => a + p.count * p.price, 0);
  const subs = STORES.filter((s) => s.status !== 'Pending').map((s) => ({ ...s, amount: PLANS.find((p) => p.name === s.plan)!.price }));
  const total = PLANS.reduce((a, p) => a + p.count, 0);
  return (
    <>
      <PageHead title="Subscriptions" sub={`Monthly recurring revenue ${naira(mrr)}`}><Link href="/platform-settings#plans" className="ad-btn ad-gold">Edit plans</Link></PageHead>
      <div className="ad-g3">
        {[...PLANS].reverse().map((p) => (
          <Card key={p.name}>
            <div className="ad-ch"><h3>{p.name}</h3><Pill>{p.name}</Pill></div>
            <div className="ad-big">{naira(p.price)}<small style={{ fontSize: 14, color: 'var(--mut)', fontWeight: 500 }}> /month</small></div>
            <p style={{ color: 'var(--mut)', margin: '4px 0 12px' }}>{p.count} subscribers · {naira(p.count * p.price)} MRR</p>
            <div className="ad-meter"><i style={{ width: `${(p.count / total) * 100}%`, background: p.color }} /></div>
            <ul style={{ listStyle: 'none', padding: 0, margin: '14px 0 0', display: 'grid', gap: 8 }}>{PERKS[p.name].map((x) => <li key={x} style={{ display: 'flex', gap: 8 }}><span style={{ color: 'var(--g)' }}><Icon n="check" size={18} sw={2.6} /></span>{x}</li>)}</ul>
          </Card>
        ))}
      </div>
      <Card><div className="ad-ch"><h3>Active subscriptions</h3></div>
        <DataTable rows={subs} text={(r) => `${r.name} ${r.plan}`} filter={{ label: 'Plan', options: ['Basic', 'Business', 'Premium'], get: (r) => r.plan }}
          cols={[{ label: 'Store', sort: (r) => r.name, render: (r) => <b>{r.name}</b> }, { label: 'Plan', render: (r) => <Pill>{r.plan}</Pill> }, { label: 'Amount', sort: (r) => r.amount, render: (r) => naira(r.amount) }, { label: 'Renews', render: () => '16 Jan 2027' }, { label: 'Status', render: (r) => <Pill>{r.status === 'Suspended' ? 'Failed' : 'Active'}</Pill> }]} />
      </Card>
    </>
  );
}

/* ---------- Transactions ---------- */
export function TransactionsView() {
  const ok = TXNS.filter((t) => t.status === 'Success');
  const vol = ok.reduce((a, t) => a + t.amount, 0);
  return (
    <>
      <PageHead title="Transactions" sub="Payments across every store, newest first" />
      <div className="ad-g4"><Kpi v={naira(vol)} l="Successful volume today" note="↑ 12.4%" /><Kpi v={`${Math.round((ok.length / TXNS.length) * 100)}%`} l="Success rate" /><Kpi v={String(TXNS.filter((t) => t.status === 'Pending').length)} l="Pending" /><Kpi v={String(TXNS.filter((t) => t.status === 'Failed').length)} l="Failed" /></div>
      <Card>
        <DataTable rows={TXNS} text={(r) => `${r.id} ${r.store} ${r.customer} ${r.method}`} filter={{ label: 'Status', options: ['Success', 'Pending', 'Failed', 'Refunded'], get: (r) => r.status }}
          cols={[{ label: 'Reference', render: (r) => <b>{r.id}</b> }, { label: 'Store', render: (r) => r.store }, { label: 'Customer', render: (r) => r.customer }, { label: 'Method', render: (r) => r.method }, { label: 'Amount', sort: (r) => r.amount, render: (r) => <b>{naira(r.amount)}</b> }, { label: 'Status', render: (r) => <Pill>{r.status}</Pill> }, { label: 'Time', render: (r) => r.at }]} />
      </Card>
    </>
  );
}

/* ---------- Analytics ---------- */
const SIGNUPS = [18, 24, 22, 31, 38, 35, 44, 52, 49, 61, 70, 82];
export function AnalyticsView() {
  const [range, setRange] = useState<Range>('90D');
  const r = revenueSeries(range);
  const funnel = [['Site visitors', 48200, 100], ['Started onboarding', 6120, 13], ['Created a store', 2840, 6], ['Paid plan', 248, 0.5]] as const;
  return (
    <>
      <PageHead title="Analytics" sub="Growth, revenue and where merchants come from"><Seg value={range} options={['7D', '30D', '90D', '1Y']} onChange={setRange} /></PageHead>
      <Card><div className="ad-ch"><h3><i><Icon n="trend" /></i>Cumulative revenue</h3><b>{naira(r.total)}</b></div><AreaChart key={range} values={r.values} labels={r.labels} format={short} /></Card>
      <div className="ad-split">
        <Card><div className="ad-ch"><h3>New merchants per month</h3></div>
          <div className="ad-bars">{SIGNUPS.map((v, i) => <div key={i} title={`${v} stores`} style={{ height: `${(v / 82) * 100}%`, animationDelay: `${i * 50}ms` }} />)}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mut)', fontSize: 12, marginTop: 8 }}><span>Jan</span><span>Jun</span><span>Dec</span></div></Card>
        <Card><div className="ad-ch"><h3>Merchants by country</h3></div>
          <div style={{ display: 'grid', gap: 14 }}>{COUNTRIES.map((c) => <div key={c.n}><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span>{c.n}</span><b>{c.v}%</b></div><div className="ad-meter"><i style={{ width: `${c.v}%` }} /></div></div>)}</div></Card>
      </div>
      <Card><div className="ad-ch"><h3>Signup funnel</h3></div>
        <div style={{ display: 'grid', gap: 14 }}>{funnel.map(([n, v, w]) => <div key={n}><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span>{n}</span><b>{v.toLocaleString()}</b></div><div className="ad-meter"><i style={{ width: `${Math.max(w, 2)}%` }} /></div></div>)}</div></Card>
    </>
  );
}

/* ---------- Marketing ---------- */
export function MarketingView() {
  const t = useToast();
  return (
    <>
      <PageHead title="Marketing" sub="Attract merchants and keep them subscribed"><button className="ad-btn ad-gold" onClick={() => t.show('Campaign draft created')}><Icon n="plus" size={18} />New campaign</button></PageHead>
      <div className="ad-g4"><Kpi v="70,760" l="People reached" note="↑ 14%" /><Kpi v="5.8%" l="Average conversion" /><Kpi v="591" l="Coupons redeemed" /><Kpi v="3" l="Campaigns running" /></div>
      <div className="ad-split">
        <Card><div className="ad-ch"><h3><i><Icon n="megaphone" /></i>Campaigns</h3></div>
          <DataTable rows={CAMPAIGNS} text={(r) => r.name + r.channel} cols={[{ label: 'Campaign', render: (r) => <b>{r.name}</b> }, { label: 'Channel', render: (r) => r.channel }, { label: 'Reach', sort: (r) => r.reach, render: (r) => r.reach.toLocaleString() }, { label: 'Conv.', sort: (r) => r.conv, render: (r) => `${r.conv}%` }, { label: 'Status', render: (r) => <Pill>{r.status}</Pill> }]} /></Card>
        <Card><div className="ad-ch"><h3>Coupons</h3></div>
          {COUPONS.map((c) => <div className="ad-set" key={c.code}><IconBubble icon="ticket" c={['#f7c548', '#d9a02e']} size={44} /><div><b style={{ letterSpacing: 1 }}>{c.code}</b><small>{c.note} · used {c.used} times</small></div><Pill>{c.status}</Pill></div>)}</Card>
      </div>
      {t.node}
    </>
  );
}

/* ---------- Customers ---------- */
export function CustomersView() {
  return (
    <>
      <PageHead title="Customers" sub="Shoppers across all Storeway stores" />
      <div className="ad-g4"><Kpi v="12,540" l="Total customers" note="↑ 16.8%" /><Kpi v="9,830" l="Active this month" /><Kpi v="1,204" l="New this month" /><Kpi v="₦38,400" l="Average spend" /></div>
      <Card><DataTable rows={CUSTOMERS} text={(r) => `${r.name} ${r.email} ${r.store} ${r.city}`} filter={{ label: 'Status', options: ['Active', 'Inactive', 'Blocked'], get: (r) => r.status }}
        cols={[{ label: 'Customer', sort: (r) => r.name, render: (r) => <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar name={r.name} size={34} /><span><b>{r.name}</b><br /><small style={{ color: 'var(--mut)' }}>{r.email}</small></span></span> }, { label: 'Store', render: (r) => r.store }, { label: 'City', render: (r) => r.city }, { label: 'Orders', sort: (r) => r.orders, render: (r) => r.orders }, { label: 'Total spent', sort: (r) => r.spent, render: (r) => <b>{naira(r.spent)}</b> }, { label: 'Status', render: (r) => <Pill>{r.status}</Pill> }]} /></Card>
    </>
  );
}

/* ---------- Support tickets ---------- */
export function TicketsView() {
  const [list, setList] = useState(TICKETS);
  const [id, setId] = useState(TICKETS[0].id);
  const [f, setF] = useState('All');
  const [reply, setReply] = useState('');
  const t = useToast();
  const cur = list.find((x) => x.id === id)!;
  const shown = list.filter((x) => f === 'All' || x.status === f);
  const update = (status: string) => setList((l) => l.map((x) => (x.id === id ? { ...x, status } : x)));
  return (
    <>
      <PageHead title="Support Tickets" sub={`${list.filter((x) => x.status !== 'Resolved').length} need attention`} />
      <div className="ad-split">
        <Card>
          <div className="ad-seg" style={{ marginBottom: 12, flexWrap: 'wrap' }}>{['All', 'Open', 'In progress', 'Resolved'].map((o) => <button key={o} className={f === o ? 'on' : ''} onClick={() => setF(o)}>{o}</button>)}</div>
          {shown.map((x) => (
            <button key={x.id} className={`ad-tk${x.id === id ? ' on' : ''}`} onClick={() => setId(x.id)}>
              <Avatar name={x.from} size={40} /><div style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.subject}</b><small style={{ color: 'var(--mut)' }}>{x.store} · {x.ago}</small></div><Pill>{x.priority}</Pill>
            </button>
          ))}
          {!shown.length && <div className="ad-empty">No tickets here</div>}
        </Card>
        <Card>
          <div className="ad-ch"><h3>{cur.subject}</h3><Pill>{cur.status}</Pill></div>
          <p style={{ color: 'var(--mut)', marginBottom: 12 }}>{cur.id} · {cur.from} from {cur.store}</p>
          <div className="ad-glass" style={{ padding: 16, borderRadius: 16, marginBottom: 14 }}>{cur.body}</div>
          <textarea className="ad-in" placeholder="Write a reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <button className="ad-btn ad-gold" disabled={!reply.trim()} onClick={() => { setReply(''); update('In progress'); t.show('Reply sent'); }}>Send reply</button>
            <button className="ad-btn ad-green" onClick={() => { update('Resolved'); t.show('Ticket resolved'); }}>Mark resolved</button>
          </div>
        </Card>
      </div>
      {t.node}
    </>
  );
}

/* ---------- Integrations ---------- */
export function IntegrationsView() {
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(INTEGRATIONS.map((i) => [i.id, i.on])));
  const t = useToast();
  return (
    <>
      <PageHead title="Integrations" sub={`${Object.values(on).filter(Boolean).length} of ${INTEGRATIONS.length} connected`} />
      <div className="ad-g3">
        {INTEGRATIONS.map((i) => (
          <Card key={i.id} className="ad-int">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="ad-ic" style={{ ['--c1' as string]: i.c[0], ['--c2' as string]: i.c[1] }}>{i.emoji}</span><b style={{ fontSize: 17 }}>{i.name}</b><span style={{ marginLeft: 'auto' }}><Toggle on={on[i.id]} label={`${i.name} connection`} onChange={(v) => { setOn({ ...on, [i.id]: v }); t.show(`${i.name} ${v ? 'connected' : 'disconnected'}`); }} /></span></div>
            <p>{i.desc}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Pill>{on[i.id] ? 'Connected' : 'Pending'}</Pill><Link href="/platform-settings#payments" className="ad-va">Configure →</Link></div>
          </Card>
        ))}
      </div>
      {t.node}
    </>
  );
}

/* ---------- Reports ---------- */
export function ReportsView() {
  const t = useToast();
  return (
    <>
      <PageHead title="Reports" sub="Statements and exports for finance and compliance" />
      <div className="ad-g3">{REPORTS.map((r) => (
        <Card key={r.name} className="ad-int"><span style={{ fontSize: 34 }}>{r.icon}</span><b style={{ fontSize: 17 }}>{r.name}</b><p>{r.desc}</p>
          <div style={{ display: 'flex', gap: 8 }}><button className="ad-btn ad-gold" onClick={() => t.show(`Preparing ${r.name}`)}>Generate</button><button className="ad-btn ad-ghost" onClick={() => t.show('Schedule saved: monthly')}>Schedule</button></div></Card>
      ))}</div>
      <Card><div className="ad-ch"><h3>Recent exports</h3></div>
        <DataTable rows={EXPORTS} text={(r) => r.name} cols={[{ label: 'Report', render: (r) => <b>{r.name}</b> }, { label: 'Created by', render: (r) => r.by }, { label: 'Date', render: (r) => r.at }, { label: 'Format', render: (r) => <Pill>{r.fmt === 'PDF' ? 'Info' : 'Basic'}</Pill> }, { label: 'Size', render: (r) => r.size }, { label: '', render: () => <button className="ad-va" onClick={() => t.show('Download started')}>Download</button> }]} /></Card>
      {t.node}
    </>
  );
}

/* ---------- Activity logs ---------- */
export function LogsView() {
  return (
    <>
      <PageHead title="Activity Logs" sub="A record of admin and system actions" />
      <Card><DataTable rows={LOGS} text={(r) => `${r.who} ${r.action} ${r.target} ${r.ip}`} filter={{ label: 'Level', options: ['Info', 'Warning', 'Critical'], get: (r) => r.level }}
        cols={[{ label: 'When', render: (r) => r.at }, { label: 'Who', render: (r) => <b>{r.who}</b> }, { label: 'Action', render: (r) => r.action }, { label: 'Target', render: (r) => r.target }, { label: 'IP address', render: (r) => r.ip }, { label: 'Level', render: (r) => <Pill>{r.level}</Pill> }]} /></Card>
    </>
  );
}
