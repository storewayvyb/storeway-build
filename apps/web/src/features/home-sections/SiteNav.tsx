'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ThemeSwitch } from './ThemeSwitch';
import { START_HREF } from './links';
import './home.css';

const LINKS = [
  { href: '/', label: 'Home', id: 'top' },
  { href: '/#why', label: 'Why Storeway', id: 'why' },
  { href: '/#start', label: 'Get Started Fast', id: 'start' },
  { href: '/#pricing', label: 'Pricing', id: 'pricing' },
  { href: '/#switch', label: 'Switch to Storeway', id: 'switch' },
];

type MenuItem = { label: string; href: string };
type TopBar = { enabled?: boolean; text?: string; href?: string };
const safe = (h?: string) => (h && /^(\/|#|https?:\/\/|mailto:|tel:)/i.test(h) ? h : '/');

export function SiteNav({ logoSrc, menu, topbar }: { logoSrc?: string; menu?: MenuItem[]; topbar?: TopBar }) {
  const custom = (menu ?? []).filter((m) => m.label);
  const links = custom.length ? custom.map((m, i) => ({ href: safe(m.href), label: m.label, id: m.href === '/' ? 'top' : m.href?.split('#')[1] || `m${i}` })) : LINKS;
  const path = usePathname();
  const [logo, setLogo] = useState<string | undefined>(logoSrc);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('top');

  useEffect(() => {
    if (logoSrc) return;
    const i = new Image();
    i.onload = () => setLogo('/media/logo.png');
    i.src = '/media/logo.png';
  }, [logoSrc]);

  useEffect(() => {
    const on = () => setScrolled(scrollY > 24);
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    LINKS.forEach((l) => { const el = document.getElementById(l.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const resize = () => innerWidth >= 960 && setOpen(false);
    addEventListener('keydown', key); addEventListener('resize', resize);
    return () => { removeEventListener('keydown', key); removeEventListener('resize', resize); document.body.style.overflow = ''; };
  }, [open]);

  if (path.startsWith('/start/onboarding') || path.startsWith('/media/upload')) return null;
  const solid = scrolled || path !== '/';

  return (
    <header className={`sn${solid ? ' sn-s' : ''}${open ? ' sn-o' : ''}`}>
      {topbar?.enabled && topbar.text && !open && (
        <a href={safe(topbar.href)} style={{ pointerEvents: 'auto', display: 'block', width: 'fit-content', maxWidth: '100%', margin: '0 auto 6px', padding: '6px 16px', borderRadius: 999, background: '#0b3b2b', color: '#fff', fontSize: 13, fontWeight: 600, textAlign: 'center', textDecoration: 'none' }}>{topbar.text}</a>
      )}
      <div className="sn-bar">
        <Link href="/" className="sn-logo" aria-label="Storeway home" onClick={() => setOpen(false)}>
          {logo ? <img src={logo} alt="Storeway" height={28} /> : <>Store<b>way</b></>}
        </Link>

        <nav className="sn-links" aria-label="Main">
          {links.map((l) => (
            <Link key={l.id} href={l.href} className={`sn-a${active === l.id ? ' on' : ''}`} aria-current={active === l.id ? 'true' : undefined}>{l.label}</Link>
          ))}
        </nav>

        <div className="sn-end">
          <span className="sn-ts"><ThemeSwitch /></span>
          <a href="/login" className="sn-login">Login</a>
          <Link href={START_HREF} className="sn-cta">Start free</Link>
          <button className="sn-bg" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="sn-sheet" onClick={() => setOpen(!open)}>
            <i /><i /><i />
          </button>
        </div>
      </div>

      <div id="sn-sheet" className="sn-sheet" inert={!open} aria-hidden={!open}>
        <span className="sn-orb sn-o1" /><span className="sn-orb sn-o2" />
        <nav aria-label="Mobile">
          {links.map((l, i) => (
            <Link key={l.id} href={l.href} style={{ '--i': i } as React.CSSProperties} className={`sn-m${active === l.id ? ' on' : ''}`} onClick={() => setOpen(false)}>
              <span>{l.label}</span><em>→</em>
            </Link>
          ))}
        </nav>
        <div className="sn-sheet-cta" style={{ '--i': links.length } as React.CSSProperties}>
          <Link href={START_HREF} className="hv-btn hv-gold" onClick={() => setOpen(false)}>Start free</Link>
          <a href="/login" className="hv-btn hv-ghost-t" onClick={() => setOpen(false)}>Login</a>
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}
