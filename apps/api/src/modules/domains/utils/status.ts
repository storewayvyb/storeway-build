import type { DnsResult } from './dns-check';

export type DomainStatus = 'pending' | 'verified' | 'active';

/** pending: ownership not proven. verified: ours to serve, traffic not confirmed yet. active: ownership proven and traffic reaches us. */
export function statusFrom(r: Pick<DnsResult, 'txtOk' | 'routingOk'>): DomainStatus {
  if (!r.txtOk) return 'pending';
  return r.routingOk ? 'active' : 'verified';
}

/** Domains in these states are served by the storefront. */
export const isServing = (status: string) => status === 'verified' || status === 'active';
