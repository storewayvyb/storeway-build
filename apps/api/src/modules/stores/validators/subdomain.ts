export const RESERVED_SUBDOMAINS = new Set([
  'www', 'api', 'admin', 'app', 'vendor', 'courier', 'builder', 'storefront', 'docs', 'developer',
  'mail', 'support', 'help', 'status', 'static', 'cdn', 'assets', 'login', 'dashboard', 'shop',
  'store', 'stores', 'billing', 'blog', 'auth', 'account', 'checkout',
  'web', 'realtime', 'scheduler', 'worker', 'ftp', 'cpanel', 'webmail', 'smtp', 'imap', 'pop', 'ns1', 'ns2', 'autodiscover',
]);

/** 3 to 30 characters: lowercase letters, numbers and dashes; no dash at either end; not reserved. */
export function validateSubdomain(value: unknown): string | null {
  if (typeof value !== 'string') return 'subdomain is required';
  const v = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(v)) {
    return 'subdomain must be 3 to 30 characters: letters, numbers and dashes, not starting or ending with a dash';
  }
  if (v.includes('--')) return 'subdomain cannot contain two dashes in a row';
  if (RESERVED_SUBDOMAINS.has(v)) return 'this subdomain is reserved';
  return null;
}
