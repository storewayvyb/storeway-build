export type Product = { name: string; price: string; emoji: string; c1: string; c2: string; stock: string };
export type CategoryKey = 'fashion' | 'beauty' | 'food' | 'tech' | 'home' | 'other';
export type ThemeKey = 'savanna' | 'emerald' | 'midnight';

const p = (name: string, price: string, emoji: string, c1: string, c2: string, stock: string): Product => ({ name, price, emoji, c1, c2, stock });

export const CATEGORIES: Record<CategoryKey, { icon: string; label: string; tagline: string; products: Product[] }> = {
  fashion: { icon: '👗', label: 'Fashion', tagline: 'Ankara, lace and everyday style', products: [
    p('Ankara wrap dress', '₦18,500', '👗', '#d9a02e', '#8a5a00', '24 in stock'), p('Leather slides', '₦12,000', '🩴', '#0f9d58', '#0b3d24', '15 in stock'),
    p('Beaded clutch', '₦9,800', '👜', '#c98a10', '#7a2e12', '8 in stock'), p('Agbada set', '₦65,000', '🧥', '#1d8a8a', '#0b3d24', '5 in stock') ] },
  beauty: { icon: '💄', label: 'Beauty', tagline: 'Natural care, made for our skin', products: [
    p('Raw shea butter 500g', '₦6,500', '🧴', '#f7d27a', '#c98a10', '80 in stock'), p('Black soap bar', '₦2,500', '🧼', '#3d2b1f', '#8a5a00', '120 in stock'),
    p('Hair growth oil', '₦7,200', '💧', '#0f9d58', '#1d8a8a', '42 in stock'), p('Lip gloss set', '₦4,900', '💄', '#e0567a', '#8a2a4a', '60 in stock') ] },
  food: { icon: '🧺', label: 'Food & Grocery', tagline: 'Fresh from the farm to your door', products: [
    p('Jollof spice mix', '₦1,800', '🌶️', '#e0603a', '#7a2e12', '200 in stock'), p('Fresh tomato basket', '₦3,500', '🍅', '#4aa83a', '#0f6d38', '30 in stock'),
    p('Palm oil 2L', '₦5,200', '🫒', '#d9a02e', '#7a4a00', '64 in stock'), p('Plantain chips', '₦1,200', '🍌', '#f7d27a', '#c98a10', '150 in stock') ] },
  tech: { icon: '🎧', label: 'Electronics', tagline: 'Gadgets with local warranty', products: [
    p('Wireless earbuds', '₦24,900', '🎧', '#1d8a8a', '#0b3d24', '35 in stock'), p('20,000mAh power bank', '₦17,500', '🔋', '#2f9d58', '#0b3d24', '50 in stock'),
    p('Smart watch', '₦38,000', '⌚', '#555555', '#111111', '12 in stock'), p('Phone case', '₦3,000', '📱', '#d9a02e', '#8a5a00', '90 in stock') ] },
  home: { icon: '🛋️', label: 'Home & Living', tagline: 'Make every room feel like home', products: [
    p('Woven basket set', '₦14,000', '🧺', '#c98a10', '#7a4a00', '18 in stock'), p('Mud cloth cushion', '₦8,500', '🛋️', '#6b4a2a', '#2a1c00', '26 in stock'),
    p('Scented candle', '₦5,500', '🕯️', '#f7d27a', '#d9a02e', '44 in stock'), p('Ceramic mug pair', '₦6,800', '☕', '#1d8a8a', '#0b3d24', '31 in stock') ] },
  other: { icon: '✨', label: 'Something else', tagline: 'Your products, your way', products: [
    p('Gift hamper', '₦22,000', '🎁', '#d9a02e', '#8a5a00', '10 in stock'), p('Handmade soap', '₦3,200', '🧼', '#0f9d58', '#0b3d24', '40 in stock'),
    p('Tote bag', '₦4,500', '👜', '#c98a10', '#7a2e12', '55 in stock'), p('Notebook', '₦2,000', '📓', '#1d8a8a', '#0b3d24', '70 in stock') ] },
};

export const PAYMENTS = [
  { id: 'paystack', icon: '💳', name: 'Paystack', note: 'Cards, bank and USSD. Instant payouts' },
  { id: 'flw', icon: '🌍', name: 'Flutterwave', note: 'Cards, mobile money, 30+ currencies' },
  { id: 'bank', icon: '🏦', name: 'Bank transfer', note: 'Customers pay to your account, you confirm' },
  { id: 'cod', icon: '🚚', name: 'Cash on delivery', note: 'Collect when the rider arrives' },
] as const;

export const THEMES: { id: ThemeKey; name: string; note: string; c1: string; c2: string }[] = [
  { id: 'savanna', name: 'Savanna', note: 'Warm gold, great for fashion', c1: '#f7d27a', c2: '#c98a10' },
  { id: 'emerald', name: 'Emerald', note: 'Fresh green, great for food', c1: '#2ee87d', c2: '#0b3d24' },
  { id: 'midnight', name: 'Midnight', note: 'Bold dark, great for tech', c1: '#1d8a8a', c2: '#04150d' },
];

export const STEPS = ['Account', 'Business', 'Products', 'Payments', 'Theme', 'Launch'] as const;
export const PREVIEW_DOMAIN = 'storeway.app'; // change to your real storefront domain
