/* Realistic card artwork, drawn in HTML/CSS. Shown wherever no image has been uploaded in the CMS. */
import type { ReactNode } from 'react';

type P = [string, string, string];
const STORES: Record<string, { bg: string; items: P[] }> = {
  fashion: { bg: '#8a2b52', items: [['👗', 'Ankara dress', '₦28,500'], ['👜', 'Tote bag', '₦19,000'], ['👡', 'Sandals', '₦15,500']] },
  leather: { bg: '#6b3f1d', items: [['👞', 'Loafers', '₦42,000'], ['💼', 'Work bag', '₦55,000'], ['👛', 'Wallet', '₦12,500']] },
  beauty: { bg: '#b0436e', items: [['💄', 'Lip tint', '₦6,500'], ['🧴', 'Shea butter', '₦8,200'], ['🌸', 'Body mist', '₦11,000']] },
  home: { bg: '#2f5d50', items: [['🛋️', 'Accent chair', '₦145,000'], ['🪴', 'Planter', '₦14,500'], ['🕯️', 'Candle set', '₦9,800']] },
  tech: { bg: '#1e3a5f', items: [['🎧', 'Headphones', '₦38,000'], ['⌚', 'Smartwatch', '₦64,000'], ['🔋', 'Power bank', '₦21,500']] },
  food: { bg: '#3d6b21', items: [['🍅', 'Tomatoes', '₦4,500'], ['🥑', 'Avocados', '₦3,800'], ['🍍', 'Pineapple', '₦2,500']] },
};
const storeFor = (t: string) => STORES[/leather/.test(t) ? 'leather' : /beauty|glow/.test(t) ? 'beauty' : /home|nest/.test(t) ? 'home' : /tech|hub/.test(t) ? 'tech' : /fresh|basket|food/.test(t) ? 'food' : 'fashion'];

function kindFor(t: string) {
  if (/switch|moves with|import/.test(t)) return 'import';
  if (/paid|pay|checkout/.test(t)) return 'checkout';
  if (/deliver|courier|shipping/.test(t)) return 'tracking';
  if (/channel|whatsapp|social/.test(t)) return 'channels';
  if (/dashboard|run it all|report/.test(t)) return 'dashboard';
  if (/start small|your customers|phone/.test(t)) return 'phone';
  if (/grow/.test(t)) return 'growth';
  if (/scale|team/.test(t)) return 'team';
  if (/built to sell|builder|theme/.test(t)) return 'builder';
  return 'store';
}

const Win = ({ url, children }: { url: string; children: ReactNode }) => (
  <div className="mk-win"><div className="mk-top"><i /><i /><i /><span>{url}</span></div><div className="mk-body">{children}</div></div>
);
const Products = ({ items }: { items: P[] }) => (
  <div className="mk-prods">{items.map(([e, n, p]) => <div key={n}><em>{e}</em><b>{n}</b><s>{p}</s></div>)}</div>
);
const Row = ({ i, a, b, c }: { i: ReactNode; a: string; b?: string; c?: ReactNode }) => (
  <div className="mk-row"><em>{i}</em><span><b>{a}</b>{b && <small>{b}</small>}</span>{c && <u>{c}</u>}</div>
);

function scene(kind: string, t: string, name: string): ReactNode {
  const st = storeFor(t);
  switch (kind) {
    case 'dashboard': return <Win url="dashboard">
      <small>Sales this week</small><div className="mk-big">₦1,284,500 <u>▲ 18%</u></div>
      <div className="mk-bars">{[38, 55, 46, 70, 62, 88, 100].map((h, k) => <i key={k} style={{ height: h + '%' }} />)}</div>
      <Row i="📦" a="Order #1048" b="Chioma A. · Lagos" c="₦47,500" /><Row i="📦" a="Order #1047" b="Tunde B. · Abuja" c="₦19,000" />
    </Win>;
    case 'checkout': return <Win url="checkout">
      <small>Total to pay</small><div className="mk-big">₦48,700</div>
      <Row i="💳" a="Card" b="Paystack · Flutterwave" c="●" /><Row i="🏦" a="Bank transfer" c="○" /><Row i="💵" a="Cash on delivery" c="○" />
      <div className="mk-btn">Pay ₦48,700</div>
    </Win>;
    case 'tracking': return <Win url="track order #1048">
      <Row i="✓" a="Order confirmed" b="9:12 AM" /><Row i="✓" a="Picked up by rider" b="11:40 AM, Ikeja" /><Row i="🛵" a="Out for delivery" b="Arriving by 3:30 PM" c="Live" /><Row i="🏠" a="Delivered" b="Lekki Phase 1" />
    </Win>;
    case 'channels': return <Win url="sales channels">
      <Row i="🌐" a="Online store" b="86 orders" c="On" /><Row i="💬" a="WhatsApp" b="54 orders" c="On" /><Row i="📸" a="Instagram" b="31 orders" c="On" /><Row i="🎵" a="TikTok" b="12 orders" c="On" />
    </Win>;
    case 'builder': return <Win url="store builder">
      <div className="mk-split"><div className="mk-side">{['Header', 'Banner', 'Products', 'Reviews', 'Footer'].map((x, k) => <i key={x} className={k === 1 ? 'on' : ''}>{x}</i>)}</div>
        <div className="mk-canvas"><div className="mk-banner" style={{ background: st.bg }}>New season<br />is here</div><Products items={st.items} /><div className="mk-btn">Publish</div></div></div>
    </Win>;
    case 'import': return <Win url="move to Storeway">
      <Row i="🛍️" a="Products" b="248 of 248 imported" c="✓" /><Row i="👥" a="Customers" b="1,932 of 1,932" c="✓" /><Row i="🧾" a="Order history" b="4,610 of 5,400" c="85%" />
      <div className="mk-prog"><i /></div><Row i="🔗" a="yourbrand.com" b="Connecting your domain" />
    </Win>;
    case 'phone': return <div className="mk-phone"><div className="mk-notch" /><div className="mk-banner" style={{ background: st.bg }}>Ada Fashion</div><Products items={st.items.slice(0, 2)} /><div className="mk-btn">Order on WhatsApp</div></div>;
    case 'growth': return <Win url="yourbrand.com">
      <Row i="🔒" a="yourbrand.com" b="Custom domain" c="Active" /><Row i="🏬" a="Lagos store" b="412 orders" c="₦6.2m" /><Row i="🏬" a="Abuja store" b="268 orders" c="₦3.9m" /><Row i="🚚" a="3 delivery partners" b="Connected" />
    </Win>;
    case 'team': return <Win url="team">
      <Row i="👩🏾" a="Amara Okafor" b="Owner" c="Online" /><Row i="👨🏾" a="Tunde Bello" b="Orders" c="Online" /><Row i="👩🏾" a="Zainab Musa" b="Products" /><Row i="🎧" a="Priority support" b="Replies in minutes" />
    </Win>;
    default: return <Win url={(name || 'yourstore').toLowerCase().replace(/[^a-z0-9]/g, '') + '.store'}>
      <div className="mk-banner" style={{ background: st.bg }}>{name || 'Your store'}</div><Products items={st.items} /><div className="mk-btn">Shop now</div>
    </Win>;
  }
}

export function Mock({ hint = '', name = '', store = false }: { hint?: string; name?: string; store?: boolean }) {
  const t = (hint + ' ' + name).toLowerCase();
  return <div className="mk" aria-hidden="true">{scene(store ? 'store' : kindFor(t), t, name)}</div>;
}

export const MOCK_CSS = `
.mk{container-type:inline-size;aspect-ratio:4/3;border-radius:14px;margin-bottom:14px;overflow:hidden;position:relative;background:radial-gradient(120% 100% at 0 0,#1f8a55,#0b3b2b)}
.tile .mk{margin-bottom:8px}.split .media .mk{margin:0}
.mk *{box-sizing:border-box}
.mk-win,.mk-phone{position:absolute;background:#fff;color:#14241c;box-shadow:0 2cqw 6cqw rgba(0,0,0,.35);font-size:4cqw;line-height:1.25;text-align:left}
.mk-win{left:7cqw;right:7cqw;top:6cqw;bottom:-2cqw;border-radius:3.5cqw 3.5cqw 0 0;display:flex;flex-direction:column}
.mk-top{display:flex;align-items:center;gap:1.4cqw;padding:2.2cqw 3cqw;border-bottom:1px solid #edf1ee}
.mk-top i{width:2cqw;height:2cqw;border-radius:50%;background:#d5ddd8}
.mk-top span{margin-left:2cqw;font-size:3.1cqw;color:#7b8b82;background:#f2f5f3;border-radius:9cqw;padding:.6cqw 3cqw}
.mk-body{padding:2.8cqw 3.5cqw;display:flex;flex-direction:column;gap:2cqw;min-height:0}
.mk-body small,.mk-row small{display:block;color:#7b8b82;font-size:3.1cqw}
.mk-big{font-size:7cqw;font-weight:800;letter-spacing:-.02em;display:flex;align-items:center;gap:2cqw;margin-top:-1cqw}
.mk-big u{text-decoration:none;font-size:3.2cqw;color:#0f7a43;background:#e3f6ea;padding:.8cqw 2cqw;border-radius:9cqw}
.mk-bars{display:flex;align-items:flex-end;gap:2cqw;height:17cqw}
.mk-bars i{flex:1;border-radius:1.2cqw 1.2cqw 0 0;background:#cfeedd}.mk-bars i:last-child{background:#17a34a}
.mk-row{display:flex;align-items:center;gap:2.5cqw;padding:1.9cqw 2.3cqw;border:1px solid #edf1ee;border-radius:2.5cqw}
.mk-row em{font-style:normal;width:7.5cqw;height:7.5cqw;flex:none;display:grid;place-items:center;border-radius:50%;background:#eef7f1;color:#0f7a43;font-size:4cqw}
.mk-row span{min-width:0;flex:1}.mk-row b{display:block;font-size:3.6cqw;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mk-row u{text-decoration:none;font-size:3.2cqw;font-weight:700;color:#0f7a43}
.mk-btn{background:#17a34a;color:#fff;text-align:center;border-radius:9cqw;padding:2.3cqw;font-size:3.5cqw;font-weight:700}
.mk-banner{border-radius:2.5cqw;color:#fff;font-weight:800;font-size:4.8cqw;padding:5cqw 3.5cqw;line-height:1.15;background-image:linear-gradient(120deg,transparent,rgba(255,255,255,.22))}
.mk-prods{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));grid-auto-flow:column;grid-auto-columns:1fr;gap:2cqw}
.mk-prods div{min-width:0}.mk-prods em{font-style:normal;display:grid;place-items:center;height:16cqw;font-size:9cqw;background:#f2f5f3;border-radius:2.5cqw}
.mk-prods b{display:block;font-size:2.9cqw;font-weight:600;margin-top:1cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mk-prods s{display:block;text-decoration:none;font-size:2.9cqw;color:#0f7a43;font-weight:700}
.mk-split{display:flex;gap:2.5cqw}.mk-side{display:grid;gap:1.6cqw;align-content:start;width:23cqw}
.mk-side i{font-style:normal;font-size:3cqw;padding:1.8cqw;border-radius:2cqw;background:#f2f5f3}.mk-side i.on{background:#e3f6ea;color:#0f7a43;font-weight:700;outline:1px solid #17a34a}
.mk-canvas{flex:1;min-width:0;display:grid;gap:2cqw}.mk-canvas .mk-banner{padding:3cqw;font-size:4cqw}.mk-canvas .mk-prods em{height:11cqw;font-size:6.5cqw}
.mk-prog{height:2cqw;border-radius:9cqw;background:#edf1ee;overflow:hidden}.mk-prog i{display:block;height:100%;width:85%;background:#17a34a}
.mk-phone{left:25cqw;right:25cqw;top:6cqw;bottom:-8cqw;border-radius:7cqw 7cqw 0 0;border:1.6cqw solid #101713;border-bottom:0;padding:2cqw 2.5cqw;display:flex;flex-direction:column;gap:2.2cqw}
.mk-notch{width:14cqw;height:2.6cqw;border-radius:9cqw;background:#101713;margin:0 auto}
.mk-phone .mk-banner{font-size:4cqw;padding:4.5cqw 2.5cqw}.mk-phone .mk-prods em{height:15cqw}.mk-phone .mk-btn{font-size:2.9cqw;padding:2cqw 1cqw}
`;
