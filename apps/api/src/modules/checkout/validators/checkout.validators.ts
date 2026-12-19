export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export interface Address {
  name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string | null;
  country: string;
}

/** Methods a shopper can pick today. Online card payment arrives with the payments module. */
export const PAYMENT_METHODS = ['cod', 'bank_transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(v: unknown, max: number, label: string, errors: string[], required: boolean): string | null {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) {
    if (required) errors.push(`${label} is required`);
    return null;
  }
  if (typeof v !== 'string' || v.trim().length > max) {
    errors.push(`${label} must be at most ${max} characters`);
    return null;
  }
  return v.trim();
}

/** "0803 123 4567", "+234 (803) 123-4567" -> digits with an optional leading +. Null if it is not a plausible number. */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  const plus = s.startsWith('+') ? '+' : '';
  const digits = s.replace(/[\s().-]/g, '').replace(/^\+/, '');
  return /^\d{7,15}$/.test(digits) ? plus + digits : null;
}

export function validateAddress(raw: unknown): Checked<Address> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const name = text(b.name, 100, 'Name', errors, true);
  const phone = normalizePhone(b.phone);
  if (!phone) errors.push('Enter a valid phone number');
  const line1 = text(b.line1, 200, 'Address', errors, true);
  const line2 = text(b.line2, 200, 'Address line 2', errors, false);
  const city = text(b.city, 80, 'City', errors, true);
  const state = text(b.state, 80, 'State', errors, true);
  const postalCode = text(b.postalCode, 20, 'Postal code', errors, false);
  const country = typeof b.country === 'string' ? b.country.trim().toUpperCase() : 'NG';
  if (!/^[A-Z]{2}$/.test(country)) errors.push('Country must be a two-letter code, e.g. NG');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { name: name!, phone: phone!, line1: line1!, line2, city: city!, state: state!, postalCode, country } };
}

export interface CheckoutInput {
  cartToken: string;
  email: string;
  address: Address;
  paymentMethod: PaymentMethod;
  note: string | null;
  idempotencyKey?: string;
}

export function validateCheckout(raw: unknown): Checked<CheckoutInput> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const cartToken = typeof b.cartToken === 'string' && b.cartToken.length >= 20 && b.cartToken.length <= 100 ? b.cartToken : null;
  if (!cartToken) errors.push('cartToken is required');
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL.test(email)) errors.push('Enter a valid email address');
  const addr = validateAddress(b.address);
  if (!addr.ok) errors.push(...addr.errors);
  if (!PAYMENT_METHODS.includes(b.paymentMethod as PaymentMethod)) errors.push('Choose a payment method');
  const note = text(b.note, 500, 'Note', errors, false);
  let idempotencyKey: string | undefined;
  if (b.idempotencyKey !== undefined) {
    if (typeof b.idempotencyKey !== 'string' || b.idempotencyKey.length < 8 || b.idempotencyKey.length > 100) errors.push('idempotencyKey must be 8 to 100 characters');
    else idempotencyKey = b.idempotencyKey;
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { cartToken: cartToken!, email, address: (addr as { ok: true; value: Address }).value, paymentMethod: b.paymentMethod as PaymentMethod, note, idempotencyKey },
  };
}

export interface CheckoutSettingsPatch { shippingFlatMinor?: number; freeShippingOverMinor?: number | null; codEnabled?: boolean }

export function validateCheckoutSettings(raw: unknown): Checked<CheckoutSettingsPatch> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const out: CheckoutSettingsPatch = {};
  const money = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 2_000_000_000;
  if (b.shippingFlatMinor !== undefined) {
    if (!money(b.shippingFlatMinor)) errors.push('shippingFlatMinor must be a whole number of kobo, 0 or more');
    else out.shippingFlatMinor = b.shippingFlatMinor as number;
  }
  if (b.freeShippingOverMinor !== undefined) {
    if (b.freeShippingOverMinor === null) out.freeShippingOverMinor = null;
    else if (!money(b.freeShippingOverMinor)) errors.push('freeShippingOverMinor must be a whole number of kobo, or null to switch it off');
    else out.freeShippingOverMinor = b.freeShippingOverMinor as number;
  }
  if (b.codEnabled !== undefined) {
    if (typeof b.codEnabled !== 'boolean') errors.push('codEnabled must be true or false');
    else out.codEnabled = b.codEnabled;
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: out };
}
