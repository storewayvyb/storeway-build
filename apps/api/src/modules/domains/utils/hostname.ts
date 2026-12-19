import { domainToASCII } from 'node:url';

export type Parsed = { ok: true; hostname: string } | { ok: false; error: string };

const RESERVED_TLDS = new Set(['local', 'localhost', 'internal', 'invalid', 'test', 'lan', 'home', 'corp', 'example']);

/**
 * What a merchant typed ("https://Shop.Example.com/about", "shop.example.com.") -> "shop.example.com".
 * Accepts only real public-looking domain names: no IPs, no ports, no usernames, no single words.
 */
export function normalizeHostname(input: unknown): Parsed {
  if (typeof input !== 'string') return { ok: false, error: 'Enter your domain, like shop.example.com' };
  let v = input.trim().toLowerCase();
  v = v.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  v = v.split(/[/?#]/)[0];
  if (v.includes('@')) return { ok: false, error: 'Enter only the domain, without a username' };
  if (/:\d*$/.test(v)) return { ok: false, error: 'Enter the domain without a port number' };
  v = v.replace(/\.$/, '');
  if (!v) return { ok: false, error: 'Enter your domain, like shop.example.com' };
  const ascii = domainToASCII(v);
  if (!ascii) return { ok: false, error: 'That does not look like a valid domain' };
  if (ascii.length > 253) return { ok: false, error: 'That domain is too long' };
  const labels = ascii.split('.');
  if (labels.length < 2) return { ok: false, error: 'Enter a full domain, like shop.example.com' };
  for (const l of labels) {
    if (l.length < 1 || l.length > 63 || !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(l)) {
      return { ok: false, error: 'That does not look like a valid domain' };
    }
  }
  const tld = labels[labels.length - 1];
  if (/^\d+$/.test(tld)) return { ok: false, error: 'Use a domain name, not an IP address' };
  if (RESERVED_TLDS.has(tld)) return { ok: false, error: 'That domain ending cannot be used on the public internet' };
  return { ok: true, hostname: ascii };
}

export { parseHost, isPlatformHost, tenantFromHost } from '@storeway/utilities';

const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'com.ng', 'org.ng', 'net.ng', 'gov.ng', 'edu.ng', 'name.ng',
  'co.za', 'org.za', 'co.ke', 'or.ke', 'com.gh', 'co.tz', 'com.au', 'net.au', 'org.au', 'co.in', 'com.br',
]);

/** shop.example.com -> example.com; blog.example.co.uk -> example.co.uk. A short built-in list, not the full public suffix list. */
export function registrableDomain(hostname: string): string {
  const labels = hostname.split('.');
  const lastTwo = labels.slice(-2).join('.');
  const take = MULTI_PART_SUFFIXES.has(lastTwo) ? 3 : 2;
  return labels.slice(-take).join('.');
}

export const isLikelyApex = (hostname: string) => registrableDomain(hostname) === hostname;
