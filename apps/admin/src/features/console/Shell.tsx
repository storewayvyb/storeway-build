'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { NAV } from './nav';
import { ADMIN_USER } from './data';
import { Avatar } from './ui';
import './console.css';

const NOTES = [
  { t: 'New store registered', s: 'TechMart Pro is waiting for approval', w: '2m' },
  { t: 'Payout failed', s: 'Home Nest · bank rejected the transfer', w: '40m' },
  { t: 'Ticket escalated', s: 'TK-2031 marked high priority', w: '1h' },
];

function setTheme(mode: 'light' | 'dark') { document.documentElement.dataset.theme = mode; localStorage.setItem('sw-theme', mode); }

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pal, setPal] = useState(false);
  const [menu, setMenu] = useState<'note' | 'me' | null>(null);
  const [unread, setUnread] = useState(3);
  const [dark, setDark] = useState(false);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('sw-theme') || 'system';
    const d = saved === 'dark' || (saved === 'system' && matchMedia('(prefers-color-scheme:dark)').matches);
    document.documentElement.dataset.theme = d ? 'dark' : 'light'; setDark(d);
  }, []);
  useEffect(() => { setOpen(false); setMenu(null); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((p) => !p); }
      if (e.key === 'Escape') { setPal(false); setMenu(null); setOpen(false); }
    };
    const c = (e: MouseEvent) => { if (bar.current && !bar.current.contains(e.target as Node)) setMenu(null); };
    addEventListener('keydown', k); addEventListener('mousedown', c);
    return () => { removeEventListener('keydown', k); removeEventListener('mousedown', c); };
  }, []);
  useEffect(() => { document.body.style.overflow = open || pal ? 'hidden' : ''; }, [open, pal]);

  const flip = () => { setTheme(dark ? 'light' : 'dark'); setDark(!dark); };
  const here = NAV.find((n) => path === n.href || path.startsWith(n.href + '/'));

  return (
    <div className={`ad${open ? ' ad-open' : ''}`}>
      <aside className="ad-side" aria-label="Sidebar">
        <Link href="/overview" className="ad-brand"><span className="ad-bag"><Icon n="bag" size={22} sw={2.2} /></span><span>Store<b>way</b></span></Link>
        <nav className="ad-nav" aria-label="Admin">
          {NAV.map((n) => {
            const on = n === here;
            return (
              <Link key={n.href} href={n.href} className={`ad-link${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined}>
                <Icon n={n.icon} size={21} /><span>{n.label}</span>{n.badge && <span className="ad-badge">{n.badge}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="ad-up">
          <span className="cr"><Icon n="crown" size={26} /></span><b>Upgrade to Pro</b>Unlock more features for your SaaS business.
          <Link href="/subscriptions" className="ad-btn ad-gold">Upgrade Plan <Icon n="arrow" size={16} /></Link>
        </div>
      </aside>
      <div className="ad-scrim" onClick={() => setOpen(false)} />

      <div className="ad-main">
        <div className="ad-top" ref={bar}>
          <button className="ad-glass ad-ib ad-burger" aria-label="Open menu" onClick={() => setOpen(true)}><Icon n="menu" /></button>
          <button className="ad-glass ad-search" onClick={() => setPal(true)} aria-label="Search"><Icon n="search" size={20} /><span>Search anything…</span><kbd>Ctrl + K</kbd></button>
          <div className="ad-tools">
            <button className="ad-glass ad-ib" onClick={flip} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}><Icon n={dark ? 'sun' : 'moon'} size={20} /></button>
            <div style={{ position: 'relative' }}>
              <button className="ad-glass ad-ib" aria-label="Notifications" aria-expanded={menu === 'note'} onClick={() => setMenu(menu === 'note' ? null : 'note')}>
                <Icon n="bell" size={21} />{unread > 0 && <span className="ad-dot">{unread}</span>}
              </button>
              {menu === 'note' && (
                <div className="ad-glass ad-pop"><h4>Notifications</h4>
                  {NOTES.map((n) => <a key={n.t} href="#" onClick={(e) => e.preventDefault()}><div style={{ flex: 1 }}><b>{n.t}</b><small>{n.s}</small></div><small>{n.w}</small></a>)}
                  <div className="sep" /><button className="it" onClick={() => setUnread(0)}><Icon n="check" size={18} />Mark all as read</button>
                </div>
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <button className="ad-glass ad-me" aria-expanded={menu === 'me'} onClick={() => setMenu(menu === 'me' ? null : 'me')}>
                <Avatar name={ADMIN_USER.name} /><div><b>{ADMIN_USER.name}</b><small>{ADMIN_USER.role}</small></div><Icon n="chevron" size={16} />
              </button>
              {menu === 'me' && (
                <div className="ad-glass ad-pop" style={{ width: 230 }}>
                  <Link href="/platform-settings"><Icon n="user" size={18} />Account settings</Link>
                  <Link href="/audit-logs"><Icon n="clock" size={18} />My activity</Link>
                  <div className="sep" /><a href="/admin/logout"><Icon n="logout" size={18} />Sign out</a>
                </div>
              )}
            </div>
          </div>
        </div>
        <main className="ad-page" key={path}>{children}</main>
      </div>
      {pal && <Palette onClose={() => setPal(false)} go={(h) => { setPal(false); router.push(h); }} flip={() => { flip(); setPal(false); }} />}
    </div>
  );
}

function Palette({ onClose, go, flip }: { onClose: () => void; go: (h: string) => void; flip: () => void }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const items = useMemo(() => {
    const all = [...NAV.map((n) => ({ key: n.href, label: n.label, hint: n.hint, icon: n.icon, run: () => go(n.href) })), { key: 'theme', label: 'Toggle dark mode', hint: 'Action', icon: 'moon' as const, run: flip }];
    return all.filter((x) => (x.label + x.hint).toLowerCase().includes(q.toLowerCase()));
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % Math.max(1, items.length)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + items.length) % Math.max(1, items.length)); }
    if (e.key === 'Enter') items[i]?.run();
  };
  return (
    <div className="ad-pal" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label="Search">
      <div className="ad-glass ad-pbox">
        <input autoFocus placeholder="Jump to a page or action…" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={key} />
        <div style={{ maxHeight: '50vh', overflowY: 'auto' }}>
          {items.map((x, k) => <a key={x.key} href="#" className={k === i ? 'on' : ''} onMouseEnter={() => setI(k)} onClick={(e) => { e.preventDefault(); x.run(); }}><Icon n={x.icon} size={20} /><span>{x.label}</span><em>{x.hint}</em></a>)}
          {!items.length && <div className="ad-empty">No matches</div>}
        </div>
      </div>
    </div>
  );
}
