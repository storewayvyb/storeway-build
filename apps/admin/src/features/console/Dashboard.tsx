'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon, type IconName } from './Icon';
import { AreaChart, CountUp, Donut, Sparkline } from './charts';
import { ACTIVITY, ADMIN_USER, PLANS, STORES, revenueSeries, short, spark, naira, type Range } from './data';
import { Avatar, Card, IconBubble, Pill, Seg } from './ui';

const RANGES: Record<Range, string> = { '7D': 'Last 7 Days', '30D': 'Last 30 Days', '90D': 'Last 90 Days', '1Y': 'Last 12 Months' };

function Stat({ icon, c, value, label, delta, color, seed, fmt }: { icon: IconName; c: string[]; value: number; label: string; delta: number; color: string; seed: number; fmt?: (n: number) => string }) {
  return (
    <div className="ad-glass ad-stat">
      <IconBubble icon={icon} c={c} />
      <div><div className="v"><CountUp to={value} format={fmt} /></div><div className="l">{label}</div><span className={`ad-up2 ${delta >= 0 ? 'up' : 'dn'}`}>{delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}%</span></div>
      <div className="sp"><Sparkline data={spark(seed)} color={color} /></div>
    </div>
  );
}

export function DashboardView() {
  const [range, setRange] = useState<Range>('30D');
  const [hello, setHello] = useState('Welcome back');
  useEffect(() => { const h = new Date().getHours(); setHello(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'); }, []);
  const rev = revenueSeries(range);
  const total = PLANS.reduce((a, p) => a + p.count, 0);
  const pct = (n: number) => Math.round((n / total) * 100);

  return (
    <>
      <div className="ad-head">
        <div><h1>{hello}, {ADMIN_USER.first}! <span aria-hidden>👋</span></h1><p>Here’s what’s happening with your SaaS business today.</p></div>
        <label className="ad-glass" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderRadius: 16 }}>
          <Icon n="calendar" size={20} />
          <select className="ad-sel" value={range} onChange={(e) => setRange(e.target.value as Range)} aria-label="Date range" style={{ background: 'none', border: 0, fontWeight: 700, outline: 0 }}>
            {(Object.keys(RANGES) as Range[]).map((r) => <option key={r} value={r}>{RANGES[r]}</option>)}
          </select>
        </label>
      </div>

      <div className="ad-g4">
        <Stat icon="store" c={['#35d27a', '#0f9d58']} value={248} label="Active Stores" delta={12.5} color="#0f9d58" seed={4} />
        <Stat icon="crown" c={['#1aa6d6', '#0b7fa8']} value={rev.total} label="Total Revenue" delta={rev.change} color="#1aa6d6" seed={9} fmt={short} />
        <Stat icon="card" c={['#f7c548', '#d9a02e']} value={1_200_000} label="This Month" delta={22.3} color="#d9a02e" seed={15} fmt={short} />
        <Stat icon="users" c={['#35d27a', '#0f9d58']} value={12500} label="Total Customers" delta={16.8} color="#0f9d58" seed={23} fmt={(n) => `${(n / 1000).toFixed(1)}K`} />
      </div>

      <div className="ad-dash">
        <Card className="m6 l6">
          <div className="ad-ch"><h3><i><Icon n="chart" /></i>Revenue Overview</h3><Seg value={range} options={['7D', '30D', '90D', '1Y']} onChange={setRange} /></div>
          <div className="ad-big">{naira(rev.total)}</div>
          <p className="ad-up2 up" style={{ margin: '2px 0 12px' }}>↑ {rev.change}% <span style={{ color: 'var(--mut)', fontWeight: 500 }}>vs previous period</span></p>
          <AreaChart key={range} values={rev.values} labels={rev.labels} format={short} />
        </Card>

        <Card className="m6 l3">
          <div className="ad-ch"><h3><i><Icon n="card" /></i>Subscription Plans</h3><Link href="/subscriptions" className="ad-va">View All →</Link></div>
          <div className="ad-donut">
            <Donut parts={PLANS} total={total} />
            <div className="ad-leg">{PLANS.map((p) => <div key={p.name}><i style={{ background: p.color }} />{p.name}<span>{p.count} · {pct(p.count)}%</span></div>)}</div>
          </div>
        </Card>

        <Card className="m12 l3">
          <div className="ad-ch"><h3><i><Icon n="activity" /></i>Recent Activity</h3><Link href="/audit-logs" className="ad-va">View All →</Link></div>
          {ACTIVITY.map((a) => (
            <div className="ad-act" key={a.t}><IconBubble icon={a.icon} c={a.c} size={42} /><div><b>{a.t}</b><small>{a.s}</small></div><time>{a.when}</time></div>
          ))}
        </Card>

        <Card className="m12 l5">
          <div className="ad-ch"><h3><i style={{ fontSize: 20 }}>🏆</i>Top Stores</h3><Link href="/merchants" className="ad-va">View All →</Link></div>
          <div className="ad-tw"><table style={{ minWidth: 420 }}>
            <thead><tr><th>Store</th><th>Plan</th><th>Revenue</th><th>Status</th></tr></thead>
            <tbody>{STORES.slice(0, 4).map((s) => (
              <tr key={s.id}><td><span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}><Avatar name={s.name} c={s.c} size={34} />{s.name}</span></td>
                <td><Pill>{s.plan}</Pill></td><td style={{ fontWeight: 700 }}>{naira(s.revenue)}</td><td><Pill>{s.status}</Pill></td></tr>
            ))}</tbody>
          </table></div>
        </Card>

        <Card className="m6 l3" >
          <div className="ad-ch"><h3><i><Icon n="shield" /></i>System Health</h3><span className="ad-pill">99.9%</span></div>
          <div style={{ textAlign: 'center' }}>
            <div className="ad-ok"><Icon n="check" size={32} sw={3} /></div>
            <b>All systems operational</b><p style={{ color: 'var(--mut)', fontSize: 12.5 }}>Last checked: 2 minutes ago</p>
            <div className="ad-chips">{['API', 'Database', 'Payments', 'CDN'].map((x) => <span key={x}><i />{x}</span>)}</div>
          </div>
        </Card>

        <Card className="ad-promo m6 l4">
          <h3>Grow Your SaaS Business</h3><p>Discover powerful tools to attract more merchants and increase revenue.</p>
          <Link href="/marketing" className="ad-btn ad-gold">View Marketing Tools <Icon n="arrow" size={16} /></Link>
          <span className="ad-rocket" aria-hidden>🚀</span>
        </Card>
      </div>
    </>
  );
}
