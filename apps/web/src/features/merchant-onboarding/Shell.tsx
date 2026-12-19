'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, PAYMENTS, PREVIEW_DOMAIN, STEPS, THEMES } from './data';
import { useOnboarding } from './context';
import { PENDING_STORE_KEY, accountProblem, createVendor, storeProblem, subdomainOf, type Progress } from './register';
import { ThemeSwitch } from '../home-sections/ThemeSwitch';
import './onboarding.css';

export const SLUGS = ['account', 'business', 'products', 'payments', 'theme', 'launch'] as const;
const BASE = '/start/onboarding';
const VENDOR_HOME = (process.env.NEXT_PUBLIC_VENDOR_HOME ?? '/vendor').replace(/\/+$/, '');
const css = (o: Record<string, string | number>) => o as React.CSSProperties;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const LAUNCH_STEPS = ['Creating your account', 'Setting up your store', 'Opening your dashboard'];

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { s, shake, reset, password, notice, setNotice } = useOnboarding();
  const [busy, setBusy] = useState(false);
  const [launch, setLaunch] = useState<{ stage: number; done: boolean; verify: boolean } | null>(null);
  const progress = useRef<Progress>({ registered: false });
  const step = Math.max(0, SLUGS.findIndex((x) => pathname.endsWith(`/${x}`)));
  const stage = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<{ path: string; dir: 'f' | 'b' } | null>(null);

  // Direction of the slide follows the step number, so the browser Back button animates backwards too.
  const last = useRef({ step, dir: 'f' as 'f' | 'b' });
  if (last.current.step !== step) last.current = { step, dir: step > last.current.step ? 'f' : 'b' };
  const dir = last.current.dir;

  // A finished page change clears the "leaving" lock; without this the next button stays dead until a reload.
  useEffect(() => { setLeaving(null); }, [pathname]);

  useLayoutEffect(() => {
    Array.from(stage.current?.firstElementChild?.children ?? []).forEach((el, i) => (el as HTMLElement).style.setProperty('--i', String(i)));
  }, [pathname]);

  async function finish() {
    setBusy(true); setNotice('');
    setLaunch({ stage: 0, done: false, verify: false });
    progress.current.onStage = (stage) => setLaunch((l) => (l ? { ...l, stage } : l));
    const started = Date.now();
    try {
      const r = await createVendor(s, password, progress.current);
      // If the admin requires email verification the store waits: keep its details so the dashboard can create it afterwards.
      if (r.mustVerify) { try { localStorage.setItem(PENDING_STORE_KEY, JSON.stringify({ name: s.name.trim(), subdomain: subdomainOf(s) })); } catch { /* storage blocked: the vendor adds the store by hand */ } }
      // Let each tick be seen even on a fast connection, then celebrate and fade into the dashboard.
      await wait(Math.max(0, 1500 - (Date.now() - started)));
      setLaunch({ stage: 3, done: true, verify: r.mustVerify });
      await wait(1100);
      reset();
      // the sign-in cookie was set by the API; the vendor app picks it up and opens this store.
      window.location.assign(r.mustVerify ? '/verify-email' : `${VENDOR_HOME}/stores/${r.storeId}`);
    } catch (e) {
      setLaunch(null);
      const m = e instanceof Error ? e.message : '';
      setNotice(/already exists/i.test(m) ? 'This email already has an account. '
        : /subdomain|address/i.test(m) ? 'That store address is taken. Go back and choose another.' : m || 'We could not create your store. Try again.');
      setBusy(false);
    }
  }

  function go(d: 1 | -1) {
    if (leaving || busy) return;
    const n = step + d;
    if (n < 0) return;
    setNotice('');
    const problem = d > 0 ? (step === 0 ? accountProblem(s, password) : step === 1 ? storeProblem(s) : null) : null;
    if (problem) { setNotice(problem); shake(); return; }
    if (n > 5) { void finish(); return; }
    setLeaving({ path: pathname, dir: d > 0 ? 'f' : 'b' });
    setTimeout(() => router.push(`${BASE}/${SLUGS[n]}`), 260);
  }

  const c = CATEGORIES[s.cat];
  const t = THEMES.find((x) => x.id === s.theme)!;
  const name = s.name || 'Your store';
  const chosen = c.products.filter((_, i) => s.sel[i]);
  const cls = leaving && leaving.path === pathname ? `out-${leaving.dir}` : `in-${dir}`;

  return (
    <div className="ob">
      <div className="ob-blob ob-b1" /><div className="ob-blob ob-b2" />
      <header className="ob-head"><Link href="/" className="ob-logo">Store<b>way</b></Link><ThemeSwitch /></header>
      <main className="wrap">
        <section className="glass card">
          <div className="stepper">
            {STEPS.map((label, i) => (
              <span key={label} style={{ display: 'contents' }}>
                {i < step ? <Link className="dot done" href={`${BASE}/${SLUGS[i]}`} title={label} aria-label={`Back to ${label}`}>✓</Link>
                  : <div className={`dot${i === step ? ' on' : ''}`} title={label}>{i + 1}</div>}
                {i < 5 && <div className="line"><i style={{ width: i < step ? '100%' : 0 }} /></div>}
              </span>
            ))}
          </div>
          <p className="meta">Step {step + 1} of 6 · {STEPS[step]}</p>

          <div className="stage" ref={stage}>
            <div key={pathname} className={`sec act ${cls}`}>{children}</div>
          </div>

          {notice && <p className="ob-err" role="alert">{notice}{/already has an account/.test(notice) && <> <a href="/login">Log in</a></>}</p>}
          <div className="foot">
            <button className="btn ghost" hidden={step === 0} onClick={() => go(-1)}>← Back</button>
            <span className="skip">{step === 2 || step === 4 ? 'You can change this later' : ''}</span>
            <button className="btn gold" disabled={busy} onClick={() => go(1)}>{busy ? 'Creating your store…' : step === 5 ? 'Go to my dashboard 🚀' : step === 4 ? 'Review & launch →' : 'Continue →'}</button>
          </div>
        </section>

        <aside className="glass pv" aria-label="Live store preview">
          <div className="chrome"><i /><i /><i /><div className="url">🔒 {subdomainOf(s) || 'yourstore'}.{PREVIEW_DOMAIN}</div></div>
          <div className="shop">
            <div className="nav"><span style={{ fontWeight: 800, color: 'var(--tx)', fontSize: 13 }}>{name}</span><span>Shop · About · Cart (0)</span></div>
            <div className="hero" style={css({ '--c1': t.c1, '--c2': t.c2 })}><h3>{name}</h3><p>{c.tagline}</p><u>Shop now</u></div>
            <div className="pgrid">
              {chosen.length ? chosen.map((p) => (
                <div key={p.name} className="pc"><div className="ph" style={css({ '--c1': p.c1, '--c2': p.c2 })}>{p.emoji}</div><div><b>{p.name}</b><span className="price">{p.price}</span></div></div>
              )) : <small style={{ padding: 10, color: 'var(--mut)' }}>Select products to preview</small>}
            </div>
            <div className="chips">{PAYMENTS.filter((p) => s.pay[p.id]).map((p) => <span key={p.id}>{p.name}</span>)}</div>
          </div>
        </aside>
      </main>

      {launch && (
        <div className={`ob-ld${launch.done ? ' done' : ''}`} role="status" aria-live="polite">
          <div className="ob-ld-card glass">
            <div className="ob-ld-ic">
              {launch.done
                ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                : <span className="ob-spin" />}
            </div>
            <h2>{launch.done ? (launch.verify ? 'Account created. Check your email' : 'You’re all set!') : 'Setting up your store…'}</h2>
            <ul>
              {LAUNCH_STEPS.map((label, i) => (
                <li key={label} className={i < launch.stage ? 'ok' : i === launch.stage ? 'now' : ''}>
                  <span className="mk">{i < launch.stage ? '✓' : ''}</span>{label}
                </li>
              ))}
            </ul>
            <div className="ob-ld-bar"><i style={{ width: `${launch.done ? 100 : Math.round((launch.stage + 0.5) * 33)}%` }} /></div>
          </div>
        </div>
      )}
    </div>
  );
}
