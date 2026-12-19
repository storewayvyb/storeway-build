import { tenantFromHost } from './hostname';

export interface OriginRules { staticOrigins: string[]; rootDomain: string }
export type OriginDecision = { allowed: false } | { allowed: true; credentials: boolean };

/**
 * Which browser origins may call the API.
 * - The platform's own apps (dashboard, builder, storefront on the platform host) may send cookies.
 * - Store pages on a tenant subdomain or a verified custom domain may call the public shop routes,
 *   but never with cookies, so a compromised store page cannot act as a signed-in merchant.
 */
export async function decideOrigin(
  origin: string | undefined,
  rules: OriginRules,
  servesHost: (host: string) => Promise<boolean>,
): Promise<OriginDecision> {
  if (!origin) return { allowed: true, credentials: false };
  if (rules.staticOrigins.includes(origin)) return { allowed: true, credentials: true };
  let host: string;
  try {
    const u = new URL(origin);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { allowed: false };
    host = u.hostname.toLowerCase();
  } catch {
    return { allowed: false };
  }
  if (tenantFromHost(host, rules.rootDomain)) return { allowed: true, credentials: false };
  if (await servesHost(host)) return { allowed: true, credentials: false };
  return { allowed: false };
}
