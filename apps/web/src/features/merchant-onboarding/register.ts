import { register, stores } from '@storeway/api-client';
import type { OnboardingState } from './context';

// Same rules as the API, so people see the problem before the request.
const RESERVED = new Set(['www','api','admin','app','vendor','courier','builder','storefront','docs','developer','mail','support','help','status','static','cdn','assets','login','dashboard','shop','store','stores','billing','blog','auth','account','checkout','web','realtime','scheduler','worker','ftp','cpanel','webmail','smtp','imap','pop','ns1','ns2','autodiscover']);

export const autoSubdomain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24);
export const subdomainOf = (s: OnboardingState) => (s.subdomain || autoSubdomain(s.name)).toLowerCase();

export function accountProblem(s: OnboardingState, password: string): string | null {
  if (!s.firstName.trim()) return 'Enter your first name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())) return 'Enter a valid email address.';
  if (password.length < 10) return 'Your password needs at least 10 characters.';
  return null;
}

export function storeProblem(s: OnboardingState): string | null {
  if (s.name.trim().length < 2) return 'Give your store a name (at least 2 characters).';
  const v = subdomainOf(s);
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(v) || v.includes('--')) return 'Store address: 3 to 30 letters, numbers or dashes, not starting or ending with a dash.';
  if (RESERVED.has(v)) return 'That store address is reserved. Choose another.';
  return null;
}

export type Progress = { registered: boolean; onStage?: (stage: number) => void };

/** Store details kept in this browser while the vendor confirms their email; the dashboard creates the store afterwards. */
export const PENDING_STORE_KEY = 'sw-pending-store';

/**
 * Creates the account (signing the vendor in), then the store they own.
 * When the admin requires email verification the store waits: the API blocks unverified accounts,
 * so the vendor verifies first and adds the store from the dashboard.
 */
export async function createVendor(s: OnboardingState, password: string, progress: Progress): Promise<{ storeId: string; mustVerify: boolean }> {
  progress.onStage?.(0);
  if (!progress.registered) {
    const name = `${s.firstName} ${s.lastName}`.trim();
    const me = await register({ email: s.email.trim(), password, name: name || undefined });
    progress.registered = true; // a retry after a store error must not register again
    if (me.verificationRequired && me.emailVerified === false) return { storeId: '', mustVerify: true };
  }
  progress.onStage?.(1);
  const store = await stores.create({ name: s.name.trim(), subdomain: subdomainOf(s) });
  progress.onStage?.(2);
  return { storeId: store.id, mustVerify: false };
}
