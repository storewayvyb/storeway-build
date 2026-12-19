'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { Card, PageHead, Toggle, useToast } from './ui';

const TABS = [['general', 'General'], ['branding', 'Branding'], ['payments', 'Payments'], ['plans', 'Plans'], ['notifications', 'Notifications'], ['security', 'Security']] as const;
type Tab = (typeof TABS)[number][0];

const DEFAULTS = {
  name: 'Storeway', email: 'support@storeway.africa', phone: '+234 800 000 0000', currency: 'NGN', timezone: 'Africa/Lagos', language: 'English', maintenance: false, signups: true,
  primary: '#0f9d58', accent: '#d9a02e', tagline: 'Build the business customers love',
  paystack: true, flutterwave: true, mode: 'Live', paystackKey: 'sk_live_xxxxxxxxxxxxxxxxxxxxxxxx', flwKey: 'FLWSECK-xxxxxxxxxxxxxxxxxxxx', commission: '2.5', txnFee: '100', payoutDays: '2',
  plans: [{ n: 'Basic', price: '4500', products: '100' }, { n: 'Business', price: '12000', products: '2000' }, { n: 'Premium', price: '25000', products: 'Unlimited' }],
  trial: '14',
  nNewStore: true, nPayout: true, nTicket: true, nFailed: true, chEmail: true, chSms: false, chWhatsapp: true,
  twofa: true, timeout: '30', allow: '', strong: true,
};
type S = typeof DEFAULTS;

export function SettingsView() {
  const [tab, setTab] = useState<Tab>('general');
  const [s, setS] = useState<S>(DEFAULTS);
  const [saved, setSaved] = useState<S>(DEFAULTS);
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [logo, setLogo] = useState<string | null>(null);
  const t = useToast();
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const set = <K extends keyof S>(k: K, v: S[K]) => setS((o) => ({ ...o, [k]: v }));

  useEffect(() => {
    const h = () => { const x = location.hash.slice(1) as Tab; if (TABS.some((q) => q[0] === x)) setTab(x); };
    h(); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h);
  }, []);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f);
  }, [dirty]);
  const go = (x: Tab) => { setTab(x); history.replaceState(null, '', `#${x}`); };
  const save = () => { setSaved(s); t.show('Settings saved'); /* TODO: PATCH /v1/admin/settings with `s` */ };

  // Email verification is a real, live setting: it saves the moment you flip it.
  const [ev, setEv] = useState<{ on: boolean; mail: boolean; ready: boolean; busy: boolean }>({ on: false, mail: false, ready: false, busy: false });
  const [testTo, setTestTo] = useState('');
  const [testing, setTesting] = useState(false);
  const unwrap = async (r: Response) => { const j = await r.json().catch(() => ({})); return (j.data ?? j) as { requireEmailVerification?: boolean; emailConfigured?: boolean; message?: string | string[] }; };
  useEffect(() => {
    fetch('/admin/_cms/platform', { credentials: 'same-origin' }).then(unwrap).then((d) => setEv({ on: !!d.requireEmailVerification, mail: !!d.emailConfigured, ready: true, busy: false })).catch(() => setEv((o) => ({ ...o, ready: true })));
  }, []);
  const msgOf = (d: { message?: string | string[] }) => (Array.isArray(d.message) ? d.message[0] : d.message) || 'Could not save';
  async function setVerify(on: boolean) {
    setEv((o) => ({ ...o, busy: true }));
    try {
      const r = await fetch('/admin/_cms/platform', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requireEmailVerification: on }) });
      const d = await unwrap(r);
      if (!r.ok) { t.show(msgOf(d)); setEv((o) => ({ ...o, busy: false })); return; }
      setEv({ on: !!d.requireEmailVerification, mail: !!d.emailConfigured, ready: true, busy: false });
      t.show(on ? 'Email verification is now required' : 'Email verification turned off');
    } catch { t.show('Could not save. Check your connection.'); setEv((o) => ({ ...o, busy: false })); }
  }
  async function sendTest() {
    setTesting(true);
    try {
      const r = await fetch('/admin/_cms/platform/test-email', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: testTo }) });
      t.show(r.ok ? 'Test email sent. Check the inbox.' : msgOf(await unwrap(r)));
    } catch { t.show('Could not send. Check your connection.'); }
    setTesting(false);
  }

  const Text = ({ k, label, hint, type = 'text' }: { k: keyof S; label: string; hint?: string; type?: string }) => (
    <div className="ad-fld"><label htmlFor={`f-${k}`}>{label}</label><input id={`f-${k}`} className="ad-in" type={type} value={String(s[k])} onChange={(e) => set(k, e.target.value as never)} />{hint && <small>{hint}</small>}</div>
  );
  const Sel = ({ k, label, opts }: { k: keyof S; label: string; opts: string[] }) => (
    <div className="ad-fld"><label htmlFor={`f-${k}`}>{label}</label><select id={`f-${k}`} className="ad-in" value={String(s[k])} onChange={(e) => set(k, e.target.value as never)}>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>
  );
  const Row = ({ k, title, note }: { k: keyof S; title: string; note: string }) => (
    <div className="ad-set"><div><b>{title}</b><small>{note}</small></div><Toggle on={Boolean(s[k])} label={title} onChange={(v) => set(k, v as never)} /></div>
  );
  const Secret = ({ k, label }: { k: 'paystackKey' | 'flwKey'; label: string }) => (
    <div className="ad-fld"><label htmlFor={`f-${k}`}>{label}</label>
      <div style={{ display: 'flex', gap: 8 }}><input id={`f-${k}`} className="ad-in" type={reveal[k] ? 'text' : 'password'} value={s[k]} onChange={(e) => set(k, e.target.value)} autoComplete="off" /><button type="button" className="ad-btn ad-ghost" onClick={() => setReveal({ ...reveal, [k]: !reveal[k] })}>{reveal[k] ? 'Hide' : 'Show'}</button></div>
      <small>Keys are stored encrypted on the server and only shown here to super admins.</small></div>
  );

  return (
    <>
      <PageHead title="Settings" sub="Configure how the Storeway platform works" />
      <div className="ad-glass ad-tabs" role="tablist">{TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>{label}</button>)}</div>

      {tab === 'general' && <Card key="g"><div className="ad-fg">
        <Text k="name" label="Platform name" /><Text k="email" label="Support email" type="email" /><Text k="phone" label="Support phone" type="tel" />
        <Sel k="currency" label="Default currency" opts={['NGN', 'GHS', 'KES', 'ZAR', 'USD']} /><Sel k="timezone" label="Time zone" opts={['Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Africa/Johannesburg']} /><Sel k="language" label="Language" opts={['English', 'French', 'Swahili']} />
      </div>
        <div style={{ marginTop: 10 }}><Row k="signups" title="Allow new merchant sign-ups" note="Turn off to pause registrations without affecting live stores." /><Row k="maintenance" title="Maintenance mode" note="Shows a maintenance page on the marketing site. Merchants can still reach their dashboards." /></div></Card>}

      {tab === 'branding' && <div className="ad-split" key="b"><Card>
        <div className="ad-fg"><div className="ad-fld"><label htmlFor="pc">Primary colour</label><div style={{ display: 'flex', gap: 10 }}><input id="pc" type="color" value={s.primary} onChange={(e) => set('primary', e.target.value)} style={{ width: 54, height: 44, border: 0, background: 'none' }} /><input className="ad-in" value={s.primary} onChange={(e) => set('primary', e.target.value)} aria-label="Primary hex" /></div></div>
          <div className="ad-fld"><label htmlFor="ac">Accent colour</label><div style={{ display: 'flex', gap: 10 }}><input id="ac" type="color" value={s.accent} onChange={(e) => set('accent', e.target.value)} style={{ width: 54, height: 44, border: 0, background: 'none' }} /><input className="ad-in" value={s.accent} onChange={(e) => set('accent', e.target.value)} aria-label="Accent hex" /></div></div></div>
        <div style={{ marginTop: 14 }}><Text k="tagline" label="Homepage tagline" /></div>
        <div className="ad-fld" style={{ marginTop: 14 }}><label htmlFor="logo">Logo</label><input id="logo" className="ad-in" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; setLogo(f ? URL.createObjectURL(f) : null); }} /><small>PNG or SVG with a transparent background, at least 400px wide.</small></div>
        <div className="ad-set" style={{ marginTop: 10 }}><div><b>Homepage hero video</b><small>Upload or replace the looping background video on the marketing site.</small></div><a className="ad-btn ad-ghost" href="/media/upload">Open uploader</a></div>
      </Card>
        <Card><div className="ad-ch"><h3>Preview</h3></div>
          <div style={{ borderRadius: 18, padding: 22, color: '#fff', background: `linear-gradient(135deg,${s.primary},#04150d)` }}>
            {logo ? <img src={logo} alt="Logo preview" style={{ height: 30 }} /> : <b style={{ fontSize: 22 }}>{s.name}</b>}
            <h3 style={{ fontSize: 24, margin: '16px 0 10px', lineHeight: 1.15 }}>{s.tagline}</h3>
            <span style={{ display: 'inline-block', padding: '10px 20px', borderRadius: 99, background: s.accent, color: '#2a1c00', fontWeight: 800 }}>Start free</span>
          </div></Card></div>}

      {tab === 'payments' && <div key="p" style={{ display: 'grid', gap: 16 }}>
        <Card><div className="ad-ch"><h3><i><Icon n="card" /></i>Gateways</h3></div>
          <Row k="paystack" title="Paystack" note="Cards, bank and USSD." /><Row k="flutterwave" title="Flutterwave" note="Cards, mobile money, 30+ currencies." />
          <div className="ad-fg" style={{ marginTop: 10 }}><Sel k="mode" label="Mode" opts={['Live', 'Test']} /><Secret k="paystackKey" label="Paystack secret key" /><Secret k="flwKey" label="Flutterwave secret key" /></div></Card>
        <Card id="fees"><div className="ad-ch"><h3>Fees and payouts</h3></div><div className="ad-fg"><Text k="commission" label="Platform commission (%)" hint="Taken from each sale on Basic plans." /><Text k="txnFee" label="Fixed fee per transaction (₦)" /><Text k="payoutDays" label="Payout delay (working days)" /></div></Card></div>}

      {tab === 'plans' && <Card key="pl"><div className="ad-ch"><h3>Plans and pricing</h3></div>
        <div style={{ display: 'grid', gap: 14 }}>{s.plans.map((p, i) => (
          <div key={p.n} className="ad-fg" style={{ alignItems: 'end' }}>
            <div className="ad-fld"><label>Plan</label><div className="ad-in" style={{ fontWeight: 800 }}>{p.n}</div></div>
            <div className="ad-fld"><label htmlFor={`pr${i}`}>Monthly price (₦)</label><input id={`pr${i}`} className="ad-in" inputMode="numeric" value={p.price} onChange={(e) => set('plans', s.plans.map((x, j) => (j === i ? { ...x, price: e.target.value.replace(/\D/g, '') } : x)))} /></div>
            <div className="ad-fld"><label htmlFor={`pd${i}`}>Product limit</label><input id={`pd${i}`} className="ad-in" value={p.products} onChange={(e) => set('plans', s.plans.map((x, j) => (j === i ? { ...x, products: e.target.value } : x)))} /></div>
          </div>))}</div>
        <div style={{ marginTop: 16, maxWidth: 280 }}><Text k="trial" label="Free trial (days)" /></div></Card>}

      {tab === 'notifications' && <div className="ad-split" key="n"><Card><div className="ad-ch"><h3>Alert me when</h3></div>
        <Row k="nNewStore" title="A new store registers" note="Includes stores waiting for approval." /><Row k="nPayout" title="A payout batch completes" note="Daily summary of settlements." /><Row k="nTicket" title="A ticket becomes high priority" note="Escalations from merchants." /><Row k="nFailed" title="Payments fail repeatedly" note="More than 5 failures in an hour." /></Card>
        <Card><div className="ad-ch"><h3>Send alerts by</h3></div><Row k="chEmail" title="Email" note="Goes to your support address." /><Row k="chSms" title="SMS" note="Requires the Termii integration." /><Row k="chWhatsapp" title="WhatsApp" note="Sent from your WhatsApp Business number." /></Card></div>}

      {tab === 'security' && <div className="ad-split" key="s"><Card><div className="ad-ch"><h3><i><Icon n="shield" /></i>Access</h3></div>
        <Row k="twofa" title="Require two-factor sign-in" note="For every admin account." /><Row k="strong" title="Strong passwords only" note="Minimum 10 characters with a number and symbol." />
        <div style={{ marginTop: 10 }}><Sel k="timeout" label="Sign out after inactivity (minutes)" opts={['15', '30', '60', '120']} /></div></Card>
        <Card><div className="ad-ch"><h3>IP allowlist</h3></div><div className="ad-fld"><label htmlFor="allow">Allowed IP addresses</label><textarea id="allow" className="ad-in" placeholder={'One per line, for example\n102.89.34.12'} value={s.allow} onChange={(e) => set('allow', e.target.value)} /><small>Leave empty to allow sign-in from anywhere.</small></div></Card></div>}
      {tab === 'security' && <Card key="ev"><div className="ad-ch"><h3>Email verification</h3></div>
        <div className="ad-set"><div><b>Require email verification</b><small>When on, new vendors must confirm their email before they can use their dashboard. Accounts that already exist stay verified.</small></div>
          <Toggle on={ev.on} label="Require email verification" onChange={(v) => { if (ev.ready && !ev.busy) void setVerify(v); }} /></div>
        {ev.ready && !ev.mail && <p style={{ margin: '12px 0 0', color: '#d9a02e' }}>Email sending is not set up yet, so this cannot be turned on. Run <code>bash tools/deploy/set-mail.sh</code> on the server, restart the app, then come back.</p>}
        <div className="ad-fld" style={{ marginTop: 14 }}><label htmlFor="testTo">Send a test email</label>
          <div style={{ display: 'flex', gap: 8 }}><input id="testTo" className="ad-in" type="email" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} /><button type="button" className="ad-btn ad-ghost" disabled={testing || !testTo} onClick={() => void sendTest()}>{testing ? 'Sending…' : 'Send test'}</button></div>
          <small>Checks that your mail settings work before you turn verification on.</small></div></Card>}

      <div className={`ad-glass ad-savebar${dirty ? ' on' : ''}`} role="region" aria-label="Unsaved changes" aria-hidden={!dirty}>
        <span>You have unsaved changes</span>
        <button className="ad-btn ad-ghost" onClick={() => setS(saved)} tabIndex={dirty ? 0 : -1}>Discard</button>
        <button className="ad-btn ad-gold" onClick={save} tabIndex={dirty ? 0 : -1}>Save changes</button>
      </div>
      {t.node}
    </>
  );
}
