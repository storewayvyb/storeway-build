import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { Domain } from '@storeway/database';
import { checkDns, dnsRecordsFor, explain } from '../utils/dns-check';
import type { Resolver } from '../utils/dns-check';
import { getDomainConfig } from '../utils/config';
import { isPlatformHost, normalizeHostname, parseHost, tenantFromHost } from '../utils/hostname';
import { isServing, statusFrom } from '../utils/status';
import { nodeResolver, tlsProbe } from './node-network';

const MAX_DOMAINS_PER_STORE = 10;
const STALE_PENDING_MS = 7 * 24 * 60 * 60 * 1000;
const code = (e: unknown) => (e as { code?: string }).code;

type Row = Domain;

@Injectable()
export class DomainsService {
  // read once at startup: a missing PLATFORM_ROOT_DOMAIN stops the API from booting instead of failing later
  private readonly cfg = getDomainConfig();
  private readonly resolver: Resolver = nodeResolver();
  private readonly servingCache = new Map<string, { ok: boolean; until: number }>();

  get rootDomain() {
    return this.cfg.rootDomain;
  }

  // ---------- merchant ----------
  async list(storeId: string) {
    const store = await prisma.store.findUnique({ where: { id: storeId }, select: { subdomain: true } });
    if (!store) throw new NotFoundException();
    const rows = await prisma.domain.findMany({ where: { storeId }, orderBy: { createdAt: 'asc' } });
    return {
      defaultHost: `${store.subdomain}.${this.cfg.rootDomain}`,
      cnameTarget: this.cfg.cnameTarget,
      domains: rows.map((d) => this.dto(d)),
    };
  }

  async add(storeId: string, input: unknown) {
    const parsed = normalizeHostname(input);
    if (!parsed.ok) throw new BadRequestException(parsed.error);
    const hostname = parsed.hostname;
    if (isPlatformHost(hostname, this.cfg.rootDomain)) throw new BadRequestException(`Addresses ending in ${this.cfg.rootDomain} cannot be added. Yours is already included`);
    if ((await prisma.domain.count({ where: { storeId } })) >= MAX_DOMAINS_PER_STORE) throw new BadRequestException(`A store can have at most ${MAX_DOMAINS_PER_STORE} domains`);

    const existing = await prisma.domain.findUnique({ where: { hostname } });
    if (existing) {
      if (existing.storeId === storeId) throw new ConflictException('You already added this domain');
      // an unproven claim must not block the real owner forever
      if (existing.status === 'pending' && Date.now() - existing.createdAt.getTime() > STALE_PENDING_MS) {
        await prisma.domain.deleteMany({ where: { id: existing.id, status: 'pending' } });
      } else {
        throw new ConflictException('This domain is already connected to another store');
      }
    }
    try {
      const row = await prisma.domain.create({ data: { storeId, hostname, verificationToken: randomBytes(18).toString('hex') } });
      return this.dto(row);
    } catch (e) {
      if (code(e) === 'P2002') throw new ConflictException('This domain is already connected to another store');
      throw e;
    }
  }

  async verify(storeId: string, domainId: string) {
    const row = await prisma.domain.findFirst({ where: { id: domainId, storeId } });
    if (!row) throw new NotFoundException();
    return this.dto(await this.check(row));
  }

  async setPrimary(storeId: string, domainId: string) {
    const row = await prisma.domain.findFirst({ where: { id: domainId, storeId } });
    if (!row) throw new NotFoundException();
    if (row.status !== 'active') throw new BadRequestException('Only a connected domain can be the main address. Run the check once your DNS records are in place');
    try {
      await prisma.$transaction([
        prisma.domain.updateMany({ where: { storeId, isPrimary: true }, data: { isPrimary: false } }),
        prisma.domain.update({ where: { id: domainId }, data: { isPrimary: true } }),
      ]);
    } catch (e) {
      if (code(e) === 'P2002') throw new ConflictException('Please try again');
      throw e;
    }
    this.servingCache.clear();
    return this.list(storeId);
  }

  async remove(storeId: string, domainId: string) {
    const res = await prisma.domain.deleteMany({ where: { id: domainId, storeId } });
    if (res.count === 0) throw new NotFoundException();
    this.servingCache.clear();
    return { id: domainId, deleted: true };
  }

  // ---------- internal: used by the storefront, the edge server and the scheduler ----------
  /** Which store owns this host, and should the visitor be sent to a different (primary) address? */
  async resolveHost(rawHost: string) {
    const host = parseHost(rawHost);
    if (!host) return null;
    const tenant = tenantFromHost(host, this.cfg.rootDomain);
    if (tenant) {
      const store = await prisma.store.findUnique({ where: { subdomain: tenant } });
      if (!store) return null;
      const primary = await prisma.domain.findFirst({ where: { storeId: store.id, isPrimary: true, status: 'active' } });
      return { tenant: store.subdomain, canonicalHost: primary?.hostname ?? host, redirect: !!primary };
    }
    const d = await prisma.domain.findUnique({ where: { hostname: host } });
    if (!d || !isServing(d.status)) return null;
    const store = await prisma.store.findUnique({ where: { id: d.storeId }, select: { subdomain: true } });
    if (!store) return null;
    const primary = d.isPrimary ? d : await prisma.domain.findFirst({ where: { storeId: d.storeId, isPrimary: true, status: 'active' } });
    return { tenant: store.subdomain, canonicalHost: primary?.hostname ?? host, redirect: !!primary && primary.hostname !== host };
  }

  /** The edge server asks this before requesting a certificate. Unproven domains get none. */
  async allowTls(rawDomain: string): Promise<boolean> {
    const host = parseHost(rawDomain);
    if (!host) return false;
    const tenant = tenantFromHost(host, this.cfg.rootDomain);
    if (tenant) return !!(await prisma.store.findUnique({ where: { subdomain: tenant }, select: { id: true } }));
    return this.servesHost(host);
  }

  /** Is this a custom domain we serve? Cached briefly because CORS asks on every request. */
  async servesHost(host: string): Promise<boolean> {
    const hit = this.servingCache.get(host);
    if (hit && hit.until > Date.now()) return hit.ok;
    const d = await prisma.domain.findUnique({ where: { hostname: host }, select: { status: true } });
    const ok = !!d && isServing(d.status);
    this.servingCache.set(host, { ok, until: Date.now() + 60_000 });
    if (this.servingCache.size > 5000) this.servingCache.clear();
    return ok;
  }

  /** For the scheduler: re-check the longest-unchecked domains, and drop claims nobody ever proved. */
  async recheck(batch = 20): Promise<{ checked: number; removed: number }> {
    const removed = await prisma.domain.deleteMany({ where: { status: 'pending', createdAt: { lt: new Date(Date.now() - 2 * STALE_PENDING_MS) } } });
    const rows = await prisma.domain.findMany({
      where: { OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(Date.now() - 10 * 60 * 1000) } }] },
      orderBy: { lastCheckedAt: { sort: 'asc', nulls: 'first' } },
      take: batch,
    });
    let checked = 0;
    for (const row of rows) {
      try { await this.check(row); checked++; } catch { /* one bad lookup must not stop the rest */ }
    }
    return { checked, removed: removed.count };
  }

  // ---------- helpers ----------
  private async check(row: Row): Promise<Row> {
    const r = await checkDns(row.hostname, row.verificationToken, this.resolver, this.cfg);
    const status = statusFrom(r);
    const sslReady = status === 'active' ? await tlsProbe(row.hostname).catch(() => false) : false;
    const hints = explain(r, row.hostname, this.cfg);
    const message = status === 'active' && !sslReady
      ? 'Connected. Your security certificate is being issued, which can take a few minutes.'
      : hints.join(' ') || null;
    const now = new Date();
    const updated = await prisma.domain.update({
      where: { id: row.id },
      data: {
        status, sslReady, message, lastCheckedAt: now,
        verifiedAt: status === 'pending' ? null : row.verifiedAt ?? now,
        activeAt: status === 'active' ? row.activeAt ?? now : null,
        isPrimary: status === 'active' ? row.isPrimary : false, // a domain that stopped working cannot stay the main address
      },
    });
    // the first working domain becomes the main address
    if (status === 'active' && !updated.isPrimary && (await prisma.domain.count({ where: { storeId: row.storeId, isPrimary: true } })) === 0) {
      await prisma.domain.update({ where: { id: row.id }, data: { isPrimary: true } }).catch(() => undefined);
    }
    this.servingCache.delete(row.hostname);
    return prisma.domain.findUniqueOrThrow({ where: { id: row.id } });
  }

  private dto(d: Row) {
    return {
      id: d.id, hostname: d.hostname, status: d.status, isPrimary: d.isPrimary, sslReady: d.sslReady,
      message: d.message, verifiedAt: d.verifiedAt, activeAt: d.activeAt, lastCheckedAt: d.lastCheckedAt,
      records: dnsRecordsFor(d.hostname, d.verificationToken, this.cfg),
    };
  }
}
