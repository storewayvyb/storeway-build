import { Resolver as DnsResolver } from 'node:dns/promises';
import tls from 'node:tls';
import type { Resolver } from '../utils/dns-check';

/**
 * Asks public DNS servers directly, so a stale cache on our own machine cannot make a correct
 * record look wrong. Override with DNS_SERVERS (comma separated).
 */
export function nodeResolver(): Resolver {
  const r = new DnsResolver({ timeout: 3000, tries: 2 });
  r.setServers((process.env.DNS_SERVERS ?? '1.1.1.1,8.8.8.8').split(',').map((s) => s.trim()).filter(Boolean));
  return {
    txt: (name) => r.resolveTxt(name),
    cname: (name) => r.resolveCname(name),
    a: (name) => r.resolve4(name),
  };
}

/**
 * Is there a valid certificate for this host? Only ever called after DNS proved the host points at
 * our own servers, so we are not connecting to addresses chosen by someone else.
 */
export function tlsProbe(host: string, timeoutMs = 4000): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: true, timeout: timeoutMs }, () => {
      const ok = socket.authorized;
      socket.end();
      resolve(ok);
    });
    socket.on('error', () => resolve(false));
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}
