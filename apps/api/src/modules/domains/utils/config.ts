import type { DomainConfig } from './dns-check';

type Env = Record<string, string | undefined>;

export function getDomainConfig(env: Env = process.env): DomainConfig {
  const root = (env.PLATFORM_ROOT_DOMAIN ?? '').trim().toLowerCase();
  if (!root) throw new Error('PLATFORM_ROOT_DOMAIN is not set');
  if (!/^[a-z0-9.-]+$/.test(root)) throw new Error('PLATFORM_ROOT_DOMAIN is not a valid domain');
  const cname = (env.DOMAIN_CNAME_TARGET ?? '').trim().toLowerCase() || `stores.${root}`;
  const ips = (env.DOMAIN_A_RECORDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return { rootDomain: root, cnameTarget: cname, ips };
}
