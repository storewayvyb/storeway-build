import { isLikelyApex, registrableDomain } from './hostname';

export interface DomainConfig {
  rootDomain: string;
  /** subdomains point here with a CNAME, e.g. stores.storeway.app */
  cnameTarget: string;
  /** apex domains point here with A records */
  ips: string[];
}

export interface Resolver {
  txt(name: string): Promise<string[][]>;
  cname(name: string): Promise<string[]>;
  a(name: string): Promise<string[]>;
}

export interface DnsResult {
  txtOk: boolean;
  routingOk: boolean;
  routingVia: 'cname' | 'a' | null;
  found: { txt: string[]; cname: string[]; a: string[] };
}

export const challengeName = (hostname: string) => `_storeway-challenge.${hostname}`;
export const challengeValue = (token: string) => `storeway-verify=${token}`;

const norm = (s: string) => s.trim().toLowerCase().replace(/\.$/, '');
const safe = async <T>(p: Promise<T[]>): Promise<T[]> => p.catch(() => []); // "no such record" is an answer, not a crash

/**
 * Two questions: does the domain owner control the DNS (our TXT record is there), and does
 * traffic reach us (CNAME to our target, or A records that are all ours).
 */
export async function checkDns(hostname: string, token: string, r: Resolver, cfg: DomainConfig): Promise<DnsResult> {
  const [txtRaw, cnameRaw, aRaw] = await Promise.all([safe(r.txt(challengeName(hostname))), safe(r.cname(hostname)), safe(r.a(hostname))]);
  const txt = txtRaw.map((chunks) => chunks.join(''));
  const cname = cnameRaw.map(norm);
  const a = aRaw.map((x) => x.trim());
  const txtOk = txt.some((t) => t.trim() === challengeValue(token));
  const viaCname = !!cfg.cnameTarget && cname.includes(norm(cfg.cnameTarget));
  const viaA = cfg.ips.length > 0 && a.length > 0 && a.every((ip) => cfg.ips.includes(ip));
  return {
    txtOk,
    routingOk: viaCname || viaA,
    routingVia: viaCname ? 'cname' : viaA ? 'a' : null,
    found: { txt, cname, a },
  };
}

export interface DnsRecord { type: 'TXT' | 'CNAME' | 'A'; name: string; host: string; value: string; note?: string }

const relative = (fqdn: string, base: string) => (fqdn === base ? '@' : fqdn.endsWith(`.${base}`) ? fqdn.slice(0, -(base.length + 1)) : fqdn);

/** The records to show the merchant. `host` is what most registrars want in the "Host" box. */
export function dnsRecordsFor(hostname: string, token: string, cfg: DomainConfig): DnsRecord[] {
  const base = registrableDomain(hostname);
  const txtName = challengeName(hostname);
  const records: DnsRecord[] = [
    {
      type: 'TXT', name: txtName, host: relative(txtName, base), value: challengeValue(token),
      note: 'Proves the domain is yours.',
    },
  ];
  if (isLikelyApex(hostname)) {
    if (cfg.ips.length) {
      for (const ip of cfg.ips) records.push({ type: 'A', name: hostname, host: '@', value: ip, note: 'Sends visitors to your store.' });
    } else {
      records.push({ type: 'CNAME', name: hostname, host: '@', value: cfg.cnameTarget, note: 'Use ALIAS or ANAME if your provider does not allow CNAME on the main domain.' });
    }
  } else {
    records.push({ type: 'CNAME', name: hostname, host: relative(hostname, base), value: cfg.cnameTarget, note: 'Sends visitors to your store.' });
  }
  return records;
}

/** Plain-language reasons shown when a check does not pass yet. */
export function explain(result: DnsResult, hostname: string, cfg: DomainConfig): string[] {
  const out: string[] = [];
  if (!result.txtOk) {
    out.push(
      result.found.txt.length
        ? `We found a record at ${challengeName(hostname)}, but its value is not the one we gave you. Check it for typos.`
        : `We could not find the TXT record at ${challengeName(hostname)} yet. DNS changes can take from a few minutes to a few hours.`,
    );
  }
  if (!result.routingOk) {
    if (result.found.cname.length && !result.found.cname.includes(norm(cfg.cnameTarget))) {
      out.push(`${hostname} points to ${result.found.cname[0]}, not to ${cfg.cnameTarget}.`);
    } else if (result.found.a.length) {
      out.push(`${hostname} points to ${result.found.a.join(', ')}, which is not our server. If you use Cloudflare, set the record to "DNS only" (grey cloud).`);
    } else {
      out.push(`${hostname} does not point anywhere yet. Add the ${isLikelyApex(hostname) && cfg.ips.length ? 'A' : 'CNAME'} record shown above.`);
    }
  }
  return out;
}
