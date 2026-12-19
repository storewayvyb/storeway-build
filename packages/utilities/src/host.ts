/** The Host header -> "shop.example.com". Port and trailing dot removed. Empty string if it is not usable. */
export function parseHost(header: string | null | undefined): string {
  if (!header) return '';
  const h = header.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return /^[a-z0-9.-]{1,253}$/.test(h) ? h : '';
}

export const isPlatformHost = (hostname: string, rootDomain: string) =>
  hostname === rootDomain || hostname.endsWith(`.${rootDomain}`);

/** "demo.storeway.app" -> "demo". Only a single label directly under the platform domain counts. */
export function tenantFromHost(host: string, rootDomain: string): string | null {
  if (!host.endsWith(`.${rootDomain}`)) return null;
  const label = host.slice(0, -(rootDomain.length + 1));
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label) ? label : null;
}

/** Hosts where the tenant is part of the path (/demo/cart) instead of the domain. Used for local development. */
export const isPathModeHost = (host: string, pathHosts: string[]) => pathHosts.includes(host);

/** Where to send a visitor who arrived on a non-primary address. Built only from a hostname the API validated. */
export function canonicalUrl(o: { protocol: string; host: string; port?: string; pathname: string; search: string }): string {
  const proto = o.protocol.endsWith(':') ? o.protocol : `${o.protocol}:`;
  return `${proto}//${o.host}${o.port ? `:${o.port}` : ''}${o.pathname}${o.search}`;
}
