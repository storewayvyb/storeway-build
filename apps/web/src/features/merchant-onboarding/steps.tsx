'use client';

import { useEffect } from 'react';
import { CATEGORIES, PAYMENTS, PREVIEW_DOMAIN, THEMES, type CategoryKey } from './data';
import { useOnboarding } from './context';
import { autoSubdomain, subdomainOf } from './register';

const css = (o: Record<string, string | number>) => o as React.CSSProperties;
export const slugify = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'yourstore';

export function AccountStep() {
  const { s, set, bad, password, setPassword } = useOnboarding();
  return (<>
    <h1>Let’s create your <em>account</em></h1><p className="sub">Free to start. No card needed.</p>
    <div className="row"><div><label>First name</label><input className="in" value={s.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Amara" autoComplete="given-name" maxLength={40} /></div><div><label>Last name</label><input className="in" value={s.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Okafor" autoComplete="family-name" maxLength={40} /></div></div>
    <div><label>Email</label><input className={`in${bad ? ' bad' : ''}`} type="email" value={s.email} onChange={(e) => set({ email: e.target.value })} placeholder="amara@homenest.ng" autoComplete="email" /></div>
    <div className="row"><div><label>Phone (optional)</label><input className="in" type="tel" value={s.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+234 803 555 0142" autoComplete="tel" /></div><div><label>Password</label><input className={`in${bad ? ' bad' : ''}`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 10 characters" autoComplete="new-password" /></div></div>
    <p className="sub" style={{ marginTop: 14 }}>Already have an account? <a href="/login" style={{ fontWeight: 700 }}>Log in</a></p>
  </>);
}

export function BusinessStep() {
  const { s, set } = useOnboarding();
  return (<>
    <h1>Tell us about your <em>business</em></h1><p className="sub">We’ll tailor products, payments and delivery to you.</p>
    <div><label>Store name</label><input className="in" value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ada Fashion" maxLength={80} /></div>
    <div><label>Store address</label><div className="row" style={{ alignItems: 'center', gridTemplateColumns: '1fr auto' }}><input className="in" value={s.subdomain || autoSubdomain(s.name)} onChange={(e) => set({ subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} placeholder="adafashion" maxLength={30} /><small style={{ color: 'var(--mut)' }}>.{PREVIEW_DOMAIN}</small></div></div>
    <div className="row">
      <div><label>Country</label><select className="in"><option>Nigeria · ₦</option><option>Ghana · GH₵</option><option>Kenya · KSh</option><option>South Africa · R</option></select></div>
      <div><label>Currently selling</label><select className="in"><option>Not yet, starting out</option><option>On WhatsApp / Instagram</option><option>In a physical shop</option><option>On another platform</option></select></div>
    </div>
    <label>What do you sell?</label>
    <div className="grid c3">
      {(Object.keys(CATEGORIES) as CategoryKey[]).map((k) => (
        <button key={k} className={`opt${s.cat === k ? ' sel' : ''}`} onClick={() => set({ cat: k, sel: [true, true, true, false] })}><span className="ic">{CATEGORIES[k].icon}</span><b>{CATEGORIES[k].label}</b></button>
      ))}
    </div>
  </>);
}

export function ProductsStep() {
  const { s, set } = useOnboarding();
  return (<>
    <h1>Add your first <em>products</em></h1><p className="sub">We filled in samples. Keep what you like, edit later.</p>
    <div className="grid">
      {CATEGORIES[s.cat].products.map((p, i) => (
        <button key={p.name} className={`opt prod glass${s.sel[i] ? ' sel' : ''}`} onClick={() => set({ sel: s.sel.map((v, j) => (j === i ? !v : v)) })}>
          <div className="ph" style={css({ '--c1': p.c1, '--c2': p.c2 })}>{p.emoji}</div>
          <div className="tx"><b>{p.name}</b><span className="price">{p.price}</span><br /><small>{p.stock}</small></div>
        </button>
      ))}
    </div>
  </>);
}

export function PaymentsStep() {
  const { s, set } = useOnboarding();
  const flip = (id: string) => set({ pay: { ...s.pay, [id]: !s.pay[id] } });
  return (<>
    <h1>Get paid the way <em>customers pay</em></h1><p className="sub">Turn on as many as you like.</p>
    <div>
      {PAYMENTS.map((p) => (
        <div key={p.id} role="switch" aria-checked={!!s.pay[p.id]} tabIndex={0} className={`pay opt glass${s.pay[p.id] ? ' sel' : ''}`} style={{ cursor: 'pointer' }}
          onClick={() => flip(p.id)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), flip(p.id))}>
          <span className="ic">{p.icon}</span><div><b>{p.name}</b><small>{p.note}</small></div><span className="sw" />
        </div>
      ))}
    </div>
  </>);
}

export function ThemeStep() {
  const { s, set } = useOnboarding();
  return (<>
    <h1>Pick a <em>look</em></h1><p className="sub">Every page can be reshaped in the builder.</p>
    <div className="grid c3">
      {THEMES.map((x) => (
        <button key={x.id} className={`opt th${s.theme === x.id ? ' sel' : ''}`} onClick={() => set({ theme: x.id })}>
          <div className="mini" style={css({ '--c1': x.c1, '--c2': x.c2 })}><i /><i /><i /></div><b>{x.name}</b><br /><small>{x.note}</small>
        </button>
      ))}
    </div>
  </>);
}

export function LaunchStep() {
  const { s } = useOnboarding();
  const c = CATEGORIES[s.cat];
  const rows = [
    ['Store', `${s.name || 'Your store'} · ${c.label}`],
    ['Products', `${s.sel.filter(Boolean).length} added with prices in ₦`],
    ['Payments', PAYMENTS.filter((p) => s.pay[p.id]).map((p) => p.name).join(', ') || 'None yet'],
    ['Theme', `${THEMES.find((t) => t.id === s.theme)!.name} theme applied`],
  ];

  useEffect(() => {
    const cols = ['#f7d27a', '#d9a02e', '#0f9d58', '#2ee87d', '#ffffff'];
    const bits = Array.from({ length: 70 }, (_, i) => {
      const e = document.createElement('i');
      e.className = 'ob-cf';
      e.style.cssText = `left:${Math.random() * 100}vw;background:${cols[i % 5]};animation-duration:${2 + Math.random() * 2.5}s;animation-delay:${Math.random() * 0.6}s;border-radius:${i % 3 ? '2px' : '50%'}`;
      document.body.appendChild(e);
      return e;
    });
    const id = setTimeout(() => bits.forEach((b) => b.remove()), 5500);
    return () => { clearTimeout(id); bits.forEach((b) => b.remove()); };
  }, []);

  return (<>
    <h1>You’re <em>ready to launch</em> 🎉</h1><p className="sub">Here’s what we set up for you.</p>
    <div>{rows.map(([a, b], i) => (
      <div key={a} className="sum glass" style={{ animation: `ob-rise .5s ${i * 0.18 + 0.2}s both` }}><span className="ck">✓</span><div><b>{a}</b><br /><small style={{ color: 'var(--mut)' }}>{b}</small></div></div>
    ))}</div>
    <div className="big">{subdomainOf(s) || 'yourstore'}.{PREVIEW_DOMAIN}</div>
  </>);
}
