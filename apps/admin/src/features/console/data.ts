export const ADMIN_USER = { name: 'Chukwukere Ezinwoke', first: 'Chukwukere', role: 'Super Admin' };

export const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
export const short = (n: number) => (n >= 1e6 ? `₦${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `₦${(n / 1e3).toFixed(0)}K` : `₦${n}`);

/** Small seeded random so charts look the same on server and client. */
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export type Range = '7D' | '30D' | '90D' | '1Y';
const END = new Date('2026-12-16T12:00:00Z');
const fmt = (d: Date, m = false) => d.toLocaleDateString('en-GB', m ? { month: 'short' } : { day: '2-digit', month: 'short' });

/** Cumulative revenue for the chosen period, ending at the period total. */
export function revenueSeries(range: Range) {
  const n = { '7D': 7, '30D': 30, '90D': 90, '1Y': 12 }[range];
  const total = { '7D': 1_120_000, '30D': 4_804_500, '90D': 13_900_000, '1Y': 52_400_000 }[range];
  const r = rng(n * 7 + 3);
  const w = Array.from({ length: n }, (_, i) => 0.7 + r() * 0.6 + (i / n) * 0.5);
  const sum = w.reduce((a, b) => a + b, 0);
  let acc = 0;
  const values = w.map((x) => (acc += (x / sum) * total));
  const labels = values.map((_, i) => {
    const d = new Date(END);
    if (range === '1Y') { d.setUTCMonth(d.getUTCMonth() - (n - 1 - i)); return fmt(d, true); }
    d.setUTCDate(d.getUTCDate() - (n - 1 - i)); return fmt(d);
  });
  return { values, labels, total, change: { '7D': 9.4, '30D': 18.7, '90D': 24.1, '1Y': 61.3 }[range] };
}

export const spark = (seed: number, n = 14) => { const r = rng(seed); let v = 40; return Array.from({ length: n }, (_, i) => (v += r() * 14 - 4 + i * 0.3)); };

export const PLANS = [
  { name: 'Premium', count: 118, color: '#0f9d58', price: 25000 },
  { name: 'Business', count: 78, color: '#1aa6d6', price: 12000 },
  { name: 'Basic', count: 52, color: '#f0b429', price: 4500 },
];

export const ACTIVITY = [
  { t: 'New store registered', s: 'TechMart Pro', when: '2m ago', icon: 'store' as const, c: ['#35d27a', '#0f9d58'] },
  { t: 'Payment received', s: '₦25,000 · Premium Plan', when: '5m ago', icon: 'card' as const, c: ['#1aa6d6', '#0b7fa8'] },
  { t: 'Support ticket', s: 'Issue with subscription', when: '12m ago', icon: 'ticket' as const, c: ['#f59e0b', '#d97706'] },
  { t: 'Plan upgraded', s: 'Fashion Hub to Business', when: '18m ago', icon: 'trend' as const, c: ['#8b7cf6', '#6d5bd6'] },
];

export const STORES = [
  { id: 'ST-1042', name: 'Fashion Hub', owner: 'Amara Okafor', plan: 'Business', revenue: 620000, orders: 412, city: 'Lagos', status: 'Active', joined: '12 Mar 2026', c: ['#0f9d58', '#0b3d24'] },
  { id: 'ST-1088', name: 'TechMart Pro', owner: 'Kwame Mensah', plan: 'Premium', revenue: 580000, orders: 297, city: 'Accra', status: 'Active', joined: '02 Apr 2026', c: ['#1aa6d6', '#0b3d24'] },
  { id: 'ST-1103', name: 'Smile Store', owner: 'Zainab Bello', plan: 'Basic', revenue: 420000, orders: 366, city: 'Abuja', status: 'Active', joined: '19 Apr 2026', c: ['#f0b429', '#8a5a00'] },
  { id: 'ST-1117', name: 'Fresh Basket', owner: 'Tunde Adeyemi', plan: 'Business', revenue: 355000, orders: 540, city: 'Ibadan', status: 'Active', joined: '30 Apr 2026', c: ['#4aa83a', '#0f6d38'] },
  { id: 'ST-1130', name: 'Home Nest', owner: 'Ngozi Eze', plan: 'Premium', revenue: 298000, orders: 133, city: 'Enugu', status: 'Pending', joined: '14 May 2026', c: ['#c98a10', '#7a2e12'] },
  { id: 'ST-1154', name: 'Ada Fashion', owner: 'Ada Nwosu', plan: 'Basic', revenue: 187500, orders: 98, city: 'Port Harcourt', status: 'Active', joined: '03 Jun 2026', c: ['#e0567a', '#8a2a4a'] },
  { id: 'ST-1171', name: 'Nairobi Naturals', owner: 'Wanjiru Kamau', plan: 'Business', revenue: 164000, orders: 120, city: 'Nairobi', status: 'Active', joined: '21 Jun 2026', c: ['#2f9d58', '#0b3d24'] },
  { id: 'ST-1190', name: 'Kente Corner', owner: 'Yaw Boateng', plan: 'Basic', revenue: 92000, orders: 61, city: 'Kumasi', status: 'Suspended', joined: '09 Jul 2026', c: ['#d9a02e', '#7a4a00'] },
  { id: 'ST-1204', name: 'Cape Gadgets', owner: 'Thabo Nkosi', plan: 'Premium', revenue: 77000, orders: 44, city: 'Cape Town', status: 'Active', joined: '28 Aug 2026', c: ['#555555', '#111111'] },
  { id: 'ST-1219', name: 'Spice Route', owner: 'Fatima Sule', plan: 'Basic', revenue: 54000, orders: 70, city: 'Kano', status: 'Pending', joined: '11 Oct 2026', c: ['#e0603a', '#7a2e12'] },
];

export const TXNS = [
  { id: 'TX-90412', store: 'Fashion Hub', customer: 'Chioma A.', amount: 18500, method: 'Paystack', status: 'Success', at: '16 Dec, 17:42' },
  { id: 'TX-90411', store: 'TechMart Pro', customer: 'Kofi B.', amount: 24900, method: 'Flutterwave', status: 'Success', at: '16 Dec, 17:31' },
  { id: 'TX-90410', store: 'Fresh Basket', customer: 'Ibrahim S.', amount: 5200, method: 'Cash on delivery', status: 'Pending', at: '16 Dec, 16:58' },
  { id: 'TX-90409', store: 'Smile Store', customer: 'Blessing O.', amount: 12000, method: 'Bank transfer', status: 'Success', at: '16 Dec, 16:20' },
  { id: 'TX-90408', store: 'Home Nest', customer: 'Peter K.', amount: 38000, method: 'Paystack', status: 'Failed', at: '16 Dec, 15:44' },
  { id: 'TX-90407', store: 'Ada Fashion', customer: 'Sade L.', amount: 9800, method: 'Paystack', status: 'Success', at: '16 Dec, 15:10' },
  { id: 'TX-90406', store: 'Nairobi Naturals', customer: 'Achieng M.', amount: 6500, method: 'Flutterwave', status: 'Refunded', at: '16 Dec, 14:02' },
  { id: 'TX-90405', store: 'Cape Gadgets', customer: 'Lerato P.', amount: 17500, method: 'Flutterwave', status: 'Success', at: '16 Dec, 13:37' },
  { id: 'TX-90404', store: 'Fashion Hub', customer: 'Uche N.', amount: 65000, method: 'Bank transfer', status: 'Success', at: '16 Dec, 12:15' },
  { id: 'TX-90403', store: 'Spice Route', customer: 'Hauwa D.', amount: 1800, method: 'Cash on delivery', status: 'Pending', at: '16 Dec, 11:48' },
];

export const CUSTOMERS = [
  { name: 'Chioma Adeyemi', email: 'chioma@mail.ng', store: 'Fashion Hub', orders: 14, spent: 214500, city: 'Lagos', status: 'Active' },
  { name: 'Kofi Boateng', email: 'kofi.b@mail.gh', store: 'TechMart Pro', orders: 6, spent: 148000, city: 'Accra', status: 'Active' },
  { name: 'Ibrahim Sani', email: 'ibrahim@mail.ng', store: 'Fresh Basket', orders: 31, spent: 96400, city: 'Kano', status: 'Active' },
  { name: 'Blessing Okoro', email: 'blessing@mail.ng', store: 'Smile Store', orders: 9, spent: 87200, city: 'Abuja', status: 'Active' },
  { name: 'Achieng Mwangi', email: 'achieng@mail.ke', store: 'Nairobi Naturals', orders: 4, spent: 41000, city: 'Nairobi', status: 'Inactive' },
  { name: 'Lerato Pule', email: 'lerato@mail.za', store: 'Cape Gadgets', orders: 3, spent: 52500, city: 'Cape Town', status: 'Active' },
  { name: 'Uche Nnamdi', email: 'uche@mail.ng', store: 'Fashion Hub', orders: 11, spent: 178000, city: 'Enugu', status: 'Active' },
  { name: 'Hauwa Danjuma', email: 'hauwa@mail.ng', store: 'Spice Route', orders: 2, spent: 7400, city: 'Kano', status: 'Blocked' },
];

export const TICKETS = [
  { id: 'TK-2031', subject: 'Issue with subscription renewal', store: 'Fashion Hub', from: 'Amara Okafor', priority: 'High', status: 'Open', ago: '12m ago', body: 'My Business plan was charged twice this month. Please check and refund the duplicate payment.' },
  { id: 'TK-2030', subject: 'Custom domain not verifying', store: 'Home Nest', from: 'Ngozi Eze', priority: 'Medium', status: 'Open', ago: '1h ago', body: 'I added the CNAME record two days ago but the domain still shows pending.' },
  { id: 'TK-2029', subject: 'Paystack payouts delayed', store: 'TechMart Pro', from: 'Kwame Mensah', priority: 'High', status: 'In progress', ago: '3h ago', body: 'Yesterday’s settlements have not reached my bank account yet.' },
  { id: 'TK-2028', subject: 'How do I import products from CSV?', store: 'Ada Fashion', from: 'Ada Nwosu', priority: 'Low', status: 'Open', ago: '5h ago', body: 'I have 200 products in a spreadsheet. Is there an import tool?' },
  { id: 'TK-2027', subject: 'Theme colours reset after publish', store: 'Smile Store', from: 'Zainab Bello', priority: 'Medium', status: 'Resolved', ago: 'Yesterday', body: 'Colours went back to default after I published. Fixed after clearing cache, thanks.' },
];

export const LOGS = [
  { at: '16 Dec, 17:44', who: 'Chukwukere E.', action: 'Updated platform setting', target: 'Default currency: NGN', ip: '102.89.34.12', level: 'Info' },
  { at: '16 Dec, 17:02', who: 'System', action: 'Settlement batch completed', target: '312 payouts · ₦8.4M', ip: '—', level: 'Info' },
  { at: '16 Dec, 16:40', who: 'Amina Yusuf', action: 'Suspended store', target: 'Kente Corner (ST-1190)', ip: '105.112.8.77', level: 'Warning' },
  { at: '16 Dec, 15:55', who: 'Chukwukere E.', action: 'Rotated API key', target: 'Paystack live key', ip: '102.89.34.12', level: 'Warning' },
  { at: '16 Dec, 14:12', who: 'Emeka Obi', action: 'Approved theme', target: 'Savanna v2.1', ip: '197.210.55.9', level: 'Info' },
  { at: '16 Dec, 11:30', who: 'Unknown', action: 'Failed admin login', target: '5 attempts', ip: '41.58.201.4', level: 'Critical' },
  { at: '15 Dec, 19:18', who: 'Amina Yusuf', action: 'Issued refund', target: 'TX-90377 · ₦6,500', ip: '105.112.8.77', level: 'Info' },
  { at: '15 Dec, 10:05', who: 'Chukwukere E.', action: 'Created plan', target: 'Business Annual', ip: '102.89.34.12', level: 'Info' },
];

export const INTEGRATIONS = [
  { id: 'paystack', name: 'Paystack', desc: 'Cards, bank and USSD payments across Nigeria and Ghana.', emoji: '💳', on: true, c: ['#35d27a', '#0f9d58'] },
  { id: 'flutterwave', name: 'Flutterwave', desc: 'Cards, mobile money and 30+ currencies.', emoji: '🌍', on: true, c: ['#f0b429', '#d97706'] },
  { id: 'whatsapp', name: 'WhatsApp Business', desc: 'Order updates and catalogue selling on WhatsApp.', emoji: '💬', on: true, c: ['#35d27a', '#0b7a3e'] },
  { id: 'termii', name: 'Termii SMS', desc: 'Transactional SMS and OTP for African networks.', emoji: '📲', on: false, c: ['#1aa6d6', '#0b7fa8'] },
  { id: 'mpesa', name: 'M-Pesa', desc: 'Mobile money collections for Kenyan merchants.', emoji: '📱', on: false, c: ['#4aa83a', '#0f6d38'] },
  { id: 'ga', name: 'Google Analytics', desc: 'Traffic and conversion tracking for storefronts.', emoji: '📈', on: true, c: ['#f59e0b', '#c2410c'] },
  { id: 'meta', name: 'Meta Pixel', desc: 'Retargeting and ad conversion tracking.', emoji: '🎯', on: false, c: ['#8b7cf6', '#6d5bd6'] },
  { id: 'smtp', name: 'Email (SMTP)', desc: 'Receipts, invoices and password resets.', emoji: '✉️', on: true, c: ['#1aa6d6', '#0f6d38'] },
  { id: 'courier', name: 'Courier network', desc: 'Pickup, delivery and proof of delivery partners.', emoji: '🚚', on: true, c: ['#d9a02e', '#7a4a00'] },
];

export const CAMPAIGNS = [
  { name: 'December Sales Boost', channel: 'Email + WhatsApp', reach: 8400, conv: 6.2, status: 'Active' },
  { name: 'New Merchant Onboarding Series', channel: 'Email', reach: 1260, conv: 18.4, status: 'Active' },
  { name: 'Switch to Storeway', channel: 'Social ads', reach: 52000, conv: 1.9, status: 'Scheduled' },
  { name: 'Black Friday Recap', channel: 'Email', reach: 9100, conv: 4.1, status: 'Ended' },
];
export const COUPONS = [
  { code: 'WELCOME30', note: '30% off first 3 months', used: 142, status: 'Active' },
  { code: 'NAIJA2026', note: '₦5,000 off annual plans', used: 61, status: 'Active' },
  { code: 'BLACKFRI', note: '40% off, ended 30 Nov', used: 388, status: 'Ended' },
];

export const REPORTS = [
  { name: 'Monthly revenue statement', desc: 'Platform revenue, fees and commissions by plan.', icon: '💰' },
  { name: 'Merchant growth', desc: 'New, active and churned stores with cohorts.', icon: '🌱' },
  { name: 'Settlements and payouts', desc: 'Every payout batch with bank references.', icon: '🏦' },
  { name: 'Tax and VAT summary', desc: 'Collected VAT per country for filing.', icon: '🧾' },
  { name: 'Disputes and refunds', desc: 'Chargebacks, refunds and outcomes.', icon: '⚖️' },
  { name: 'Support performance', desc: 'Response times and resolution rates.', icon: '🎧' },
];
export const EXPORTS = [
  { name: 'Revenue statement, November 2026', by: 'Chukwukere E.', at: '01 Dec 2026', size: '412 KB', fmt: 'PDF' },
  { name: 'Merchant growth, Q3 2026', by: 'Amina Yusuf', at: '03 Oct 2026', size: '1.2 MB', fmt: 'XLSX' },
  { name: 'Settlements, week 49', by: 'System', at: '07 Dec 2026', size: '286 KB', fmt: 'CSV' },
];
export const COUNTRIES = [{ n: '🇳🇬 Nigeria', v: 62 }, { n: '🇬🇭 Ghana', v: 14 }, { n: '🇰🇪 Kenya', v: 11 }, { n: '🇿🇦 South Africa', v: 8 }, { n: '🌍 Other', v: 5 }];
