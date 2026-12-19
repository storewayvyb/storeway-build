export const REFRESH_COOKIE = 'sw_refresh';
// Set COOKIE_PATH to match where the API is mounted (for example /api/v1/auth behind a gateway),
// and COOKIE_DOMAIN (for example .example.com) when the web and vendor apps use different subdomains.
const COOKIE_PATH = process.env.COOKIE_PATH || '/v1/auth';
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN;

export function parseCookies(header: string | string[] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = Array.isArray(header) ? header.join(';') : header ?? '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    const name = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (!(name in out)) {
      try { out[name] = decodeURIComponent(value); } catch { /* skip malformed values */ }
    }
  }
  return out;
}

/** HttpOnly so scripts cannot read it, scoped to the auth routes, Secure in production. */
export function refreshCookie(token: string, maxAgeSeconds: number, secure: boolean): string {
  return [
    `${REFRESH_COOKIE}=${encodeURIComponent(token)}`,
    `Path=${COOKIE_PATH}`,
    COOKIE_DOMAIN ? `Domain=${COOKIE_DOMAIN}` : '',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Lax',
    secure ? 'Secure' : '',
  ].filter(Boolean).join('; ');
}

export const clearRefreshCookie = (secure: boolean) => refreshCookie('', 0, secure);
