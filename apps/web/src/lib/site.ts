export type Settings = { theme: 'light' | 'dark' | 'system'; lock: boolean };
export const VENDOR_URL = process.env.NEXT_PUBLIC_VENDOR_URL ?? '/login';

export async function getSettings(): Promise<Settings> {
  try {
    const base = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1';
    const r = await fetch(`${base}/site-settings`, { next: { revalidate: 30 } });
    if (r.ok) {
      const j = await r.json();
      const d = j.data ?? j;
      return { theme: ['light', 'dark', 'system'].includes(d.theme) ? d.theme : 'system', lock: !!d.lock };
    }
  } catch {}
  return { theme: 'system', lock: false };
}

export const FEATURES = [
  { i: '💳', t: 'Get paid your way', d: 'Paystack, Flutterwave, Stripe, bank transfer and cash on delivery in one checkout.' },
  { i: '🎨', t: 'Store builder', d: 'Drag-and-drop pages and themes, so your store looks like your brand.' },
  { i: '🌍', t: 'Your own domain', d: 'Launch on a free subdomain, then connect your own domain when you are ready.' },
  { i: '🚚', t: 'Delivery built in', d: 'Connect local couriers, print labels and let customers track every order.' },
  { i: '💬', t: 'Talk to customers', d: 'Order updates by email, SMS and WhatsApp without extra tools.' },
  { i: '📈', t: 'Wallet and reports', d: 'See sales, settlements and withdrawals clearly, in your currency.' },
];

export const PLANS = [
  { n: 'Starter', p: '₦0', f: ['1 store', '50 products', 'Storeway subdomain', 'Card and transfer payments'], hot: false },
  { n: 'Growth', p: '₦15,000', f: ['3 stores', 'Unlimited products', 'Custom domain', 'Delivery partners', 'WhatsApp and SMS alerts'], hot: true },
  { n: 'Scale', p: '₦45,000', f: ['Unlimited stores', 'Team accounts', 'Developer API', 'Priority support', 'Advanced reports'], hot: false },
];

export const STEPS = [
  { t: 'Create your Storeway account', d: 'It takes a few minutes and needs no card.' },
  { t: 'Bring your products over', d: 'Import a spreadsheet of products, prices and photos.' },
  { t: 'Pick a theme and connect payments', d: 'Match your brand, then turn on the payment methods you want.' },
  { t: 'Point your domain and go live', d: 'We guide you through the DNS change so your customers keep finding you.' },
];
