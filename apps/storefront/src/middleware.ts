import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { canonicalUrl, isPathModeHost, parseHost } from '@storeway/utilities';

const API = (process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1').replace(/\/+$/, '');
const KEY = process.env.INTERNAL_API_KEY ?? '';
const ROOT = (process.env.PLATFORM_ROOT_DOMAIN ?? 'localhost').toLowerCase();
// hosts where the store is chosen by the path (/demo/cart): local development
const PATH_HOSTS = (process.env.STOREFRONT_PATH_HOSTS ?? 'localhost,127.0.0.1').split(',').map((h) => h.trim().toLowerCase());

interface Resolved { tenant: string; canonicalHost: string; redirect: boolean }

const cache = new Map<string, { value: Resolved | null; until: number }>();

/** Asks the API which store owns this host. Remembered briefly, including "nobody", so unknown hosts cannot hammer the API. */
async function resolve(host: string): Promise<Resolved | null> {
  const hit = cache.get(host);
  if (hit && hit.until > Date.now()) return hit.value;
  let value: Resolved | null = null;
  let ttl = 60_000;
  try {
    const res = await fetch(`${API}/internal/domains/resolve?host=${encodeURIComponent(host)}`, {
      headers: { 'x-internal-key': KEY },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) value = (await res.json()) as Resolved;
    else if (res.status !== 404) ttl = 5_000; // API trouble: try again soon
  } catch {
    ttl = 5_000;
  }
  if (cache.size > 2000) cache.clear();
  cache.set(host, { value, until: Date.now() + ttl });
  return value;
}

export async function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.delete('x-sw-base'); // never trust this from the outside
  const host = parseHost(req.headers.get('host'));

  if (!host) return new NextResponse('Bad request', { status: 400 });
  if (isPathModeHost(host, PATH_HOSTS)) return NextResponse.next({ request: { headers } });

  const found = await resolve(host);
  if (!found) return new NextResponse('This store could not be found.', { status: 404 });

  const { pathname, search } = req.nextUrl;
  if (found.redirect && found.canonicalHost !== host) {
    const local = ROOT === 'localhost';
    return NextResponse.redirect(
      canonicalUrl({
        protocol: local ? req.nextUrl.protocol : 'https:',
        host: found.canonicalHost,
        port: local ? req.nextUrl.port : undefined,
        pathname,
        search,
      }),
      308,
    );
  }

  // the store is chosen by the domain, so pages live at the top level: /cart, /products/shirt
  headers.set('x-sw-base', '');
  const url = req.nextUrl.clone();
  url.pathname = `/${found.tenant}${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
