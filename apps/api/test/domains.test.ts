import { it } from 'vitest';
import assert from 'node:assert/strict';
import { canonicalUrl, isPathModeHost, parseHost, tenantFromHost } from '@storeway/utilities';
import { isLikelyApex, isPlatformHost, normalizeHostname, registrableDomain } from '../src/modules/domains/utils/hostname';
import { challengeName, challengeValue, checkDns, dnsRecordsFor, explain } from '../src/modules/domains/utils/dns-check';
import type { DomainConfig, Resolver } from '../src/modules/domains/utils/dns-check';
import { getDomainConfig } from '../src/modules/domains/utils/config';
import { statusFrom, isServing } from '../src/modules/domains/utils/status';
import { decideOrigin } from '../src/modules/domains/utils/origin';
import { getInternalKey, keysMatch } from '../src/common/auth/internal';
import { JOBS, guarded } from '@storeway/queue';
import { can } from '@storeway/permissions';

const cfg: DomainConfig = { rootDomain: 'storeway.app', cnameTarget: 'stores.storeway.app', ips: ['203.0.113.10', '203.0.113.11'] };

const resolver = (data: { txt?: Record<string, string[][]>; cname?: Record<string, string[]>; a?: Record<string, string[]> }): Resolver => ({
  txt: async (n) => { const v = data.txt?.[n]; if (!v) throw Object.assign(new Error('ENODATA'), { code: 'ENODATA' }); return v; },
  cname: async (n) => { const v = data.cname?.[n]; if (!v) throw Object.assign(new Error('ENODATA'), { code: 'ENODATA' }); return v; },
  a: async (n) => { const v = data.a?.[n]; if (!v) throw Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }); return v; },
});

it('domain names are cleaned and checked', () => {
  const ok = (s: unknown) => { const r = normalizeHostname(s); assert.ok(r.ok, String(s)); return r.ok ? r.hostname : ''; };
  const bad = (s: unknown) => assert.ok(!normalizeHostname(s).ok, String(s));
  assert.equal(ok('Shop.Example.COM'), 'shop.example.com');
  assert.equal(ok(' https://shop.example.com/about?x=1#y '), 'shop.example.com');
  assert.equal(ok('shop.example.com.'), 'shop.example.com');
  assert.equal(ok('münchen.example.de'), 'xn--mnchen-3ya.example.de');
  assert.equal(ok('a-b.example.co.uk'), 'a-b.example.co.uk');
  for (const v of ['localhost', 'example', '192.168.0.1', '10.0.0.1', 'http://user@shop.example.com', 'shop.example.com:8080', 'shop..example.com', '-bad.example.com', 'bad-.example.com', 'a b.example.com', 'foo.local', 'foo.internal', '', '   ', 'a'.repeat(64) + '.com', ('a.'.repeat(130)) + 'com', 123, null, undefined, '*.example.com', 'exa_mple.com']) bad(v);

  assert.equal(parseHost('Shop.Example.com:3005'), 'shop.example.com');
  assert.equal(parseHost('shop.example.com.'), 'shop.example.com');
  assert.equal(parseHost('bad host'), '');
  assert.equal(parseHost('[::1]:3000'), '');
  assert.equal(parseHost(undefined), '');
  assert.equal(tenantFromHost('demo.storeway.app', 'storeway.app'), 'demo');
  assert.equal(tenantFromHost('a.b.storeway.app', 'storeway.app'), null);
  assert.equal(tenantFromHost('storeway.app', 'storeway.app'), null);
  assert.equal(tenantFromHost('demo.localhost', 'localhost'), 'demo');
  assert.equal(tenantFromHost('evilstoreway.app', 'storeway.app'), null);
  assert.equal(isPlatformHost('storeway.app', 'storeway.app'), true);
  assert.equal(isPlatformHost('x.storeway.app', 'storeway.app'), true);
  assert.equal(isPlatformHost('notstoreway.app', 'storeway.app'), false);
  assert.equal(registrableDomain('shop.example.com'), 'example.com');
  assert.equal(registrableDomain('shop.example.co.uk'), 'example.co.uk');
  assert.equal(registrableDomain('example.com.ng'), 'example.com.ng');
  assert.equal(isLikelyApex('example.com'), true);
  assert.equal(isLikelyApex('example.com.ng'), true);
  assert.equal(isLikelyApex('shop.example.com'), false);
  assert.equal(isPathModeHost('localhost', ['localhost', '127.0.0.1']), true);
  assert.equal(isPathModeHost('demo.localhost', ['localhost']), false);
  assert.equal(canonicalUrl({ protocol: 'https:', host: 'shop.example.com', pathname: '/cart', search: '?a=1' }), 'https://shop.example.com/cart?a=1');
  assert.equal(canonicalUrl({ protocol: 'http', host: 'demo.localhost', port: '3005', pathname: '/', search: '' }), 'http://demo.localhost:3005/');
});

it('dns checks: ownership and routing', async () => {
  const token = 'abc123';
  const h = 'shop.example.com';
  const txt = { [challengeName(h)]: [[challengeValue(token)]] };

  // everything right: CNAME to us
  let r = await checkDns(h, token, resolver({ txt, cname: { [h]: ['Stores.Storeway.App.'] }, a: { [h]: ['198.51.100.9'] } }), cfg);
  assert.deepEqual([r.txtOk, r.routingOk, r.routingVia], [true, true, 'cname']);
  // TXT split into chunks by the DNS provider still matches
  r = await checkDns(h, token, resolver({ txt: { [challengeName(h)]: [['storeway-ver', 'ify=abc123']] }, cname: { [h]: ['stores.storeway.app'] } }), cfg);
  assert.equal(r.txtOk, true);
  // A records that are all ours
  r = await checkDns('example.com', token, resolver({ txt: { [challengeName('example.com')]: [[challengeValue(token)]] }, a: { 'example.com': ['203.0.113.10', '203.0.113.11'] } }), cfg);
  assert.deepEqual([r.txtOk, r.routingOk, r.routingVia], [true, true, 'a']);
  // a mix of ours and someone else's is not routed to us
  r = await checkDns('example.com', token, resolver({ txt: { [challengeName('example.com')]: [[challengeValue(token)]] }, a: { 'example.com': ['203.0.113.10', '8.8.8.8'] } }), cfg);
  assert.equal(r.routingOk, false);
  // nothing published yet: not an error, just "not yet"
  r = await checkDns(h, token, resolver({}), cfg);
  assert.deepEqual([r.txtOk, r.routingOk], [false, false]);
  // wrong token
  r = await checkDns(h, token, resolver({ txt: { [challengeName(h)]: [['storeway-verify=other']] }, cname: { [h]: ['stores.storeway.app'] } }), cfg);
  assert.deepEqual([r.txtOk, r.routingOk], [false, true]);
  // no configured IPs: A records can never count
  r = await checkDns('example.com', token, resolver({ a: { 'example.com': ['203.0.113.10'] } }), { ...cfg, ips: [] });
  assert.equal(r.routingOk, false);

  assert.equal(statusFrom({ txtOk: false, routingOk: true }), 'pending');
  assert.equal(statusFrom({ txtOk: true, routingOk: false }), 'verified');
  assert.equal(statusFrom({ txtOk: true, routingOk: true }), 'active');
  assert.equal(isServing('pending'), false);
  assert.equal(isServing('verified') && isServing('active'), true);

  // advice
  const none = await checkDns(h, token, resolver({}), cfg);
  const msgs = explain(none, h, cfg).join(' ');
  assert.ok(msgs.includes('_storeway-challenge.shop.example.com') && msgs.includes('CNAME'));
  const wrongTxt = explain(await checkDns(h, token, resolver({ txt: { [challengeName(h)]: [['nope']] } }), cfg), h, cfg).join(' ');
  assert.ok(wrongTxt.includes('typos'));
  const proxied = explain(await checkDns(h, token, resolver({ txt, a: { [h]: ['104.16.0.1'] } }), cfg), h, cfg).join(' ');
  assert.ok(proxied.includes('DNS only'));
  const elsewhere = explain(await checkDns(h, token, resolver({ txt, cname: { [h]: ['shops.other.com'] } }), cfg), h, cfg).join(' ');
  assert.ok(elsewhere.includes('shops.other.com'));
  assert.deepEqual(explain(await checkDns(h, token, resolver({ txt, cname: { [h]: ['stores.storeway.app'] } }), cfg), h, cfg), []);
});

it('records shown to the merchant', () => {
  const sub = dnsRecordsFor('shop.example.com', 'tok', cfg);
  assert.deepEqual(sub.map((r) => [r.type, r.host]), [['TXT', '_storeway-challenge.shop'], ['CNAME', 'shop']]);
  assert.equal(sub[0].value, 'storeway-verify=tok');
  assert.equal(sub[1].value, 'stores.storeway.app');
  const apex = dnsRecordsFor('example.com', 'tok', cfg);
  assert.deepEqual(apex.map((r) => [r.type, r.host, r.value]), [['TXT', '_storeway-challenge', 'storeway-verify=tok'], ['A', '@', '203.0.113.10'], ['A', '@', '203.0.113.11']]);
  const apexNoIp = dnsRecordsFor('example.co.uk', 'tok', { ...cfg, ips: [] });
  assert.equal(apexNoIp[1].type, 'CNAME');
  assert.equal(apexNoIp[1].host, '@');
  assert.equal(dnsRecordsFor('a.example.co.uk', 't', cfg)[1].host, 'a');
});

it('config and internal key', () => {
  assert.throws(() => getDomainConfig({}));
  assert.throws(() => getDomainConfig({ PLATFORM_ROOT_DOMAIN: 'bad domain!' }));
  assert.deepEqual(getDomainConfig({ PLATFORM_ROOT_DOMAIN: 'Storeway.App', DOMAIN_A_RECORDS: '1.1.1.1, 2.2.2.2' }), { rootDomain: 'storeway.app', cnameTarget: 'stores.storeway.app', ips: ['1.1.1.1', '2.2.2.2'] });
  assert.equal(getDomainConfig({ PLATFORM_ROOT_DOMAIN: 'storeway.app', DOMAIN_CNAME_TARGET: 'edge.storeway.app' }).cnameTarget, 'edge.storeway.app');
  assert.throws(() => getInternalKey({}));
  assert.throws(() => getInternalKey({ INTERNAL_API_KEY: 'short' }));
  assert.throws(() => getInternalKey({ INTERNAL_API_KEY: 'change-me-' + 'x'.repeat(30), NODE_ENV: 'production' }));
  const key = 'k'.repeat(40);
  assert.equal(getInternalKey({ INTERNAL_API_KEY: key }), key);
  assert.equal(keysMatch(key, key), true);
  assert.equal(keysMatch('x'.repeat(40), key), false);
  assert.equal(keysMatch('short', key), false);
  assert.equal(keysMatch(undefined, key), false);
  assert.equal(keysMatch('', key), false);
});

it('which browser origins may call the API', async () => {
  const rules = { staticOrigins: ['http://localhost:3001', 'https://dashboard.storeway.app'], rootDomain: 'storeway.app' };
  const serves = async (h: string) => h === 'shop.example.com';
  assert.deepEqual(await decideOrigin('https://dashboard.storeway.app', rules, serves), { allowed: true, credentials: true });
  assert.deepEqual(await decideOrigin('https://demo.storeway.app', rules, serves), { allowed: true, credentials: false });   // store page: no cookies
  assert.deepEqual(await decideOrigin('https://shop.example.com', rules, serves), { allowed: true, credentials: false });
  assert.deepEqual(await decideOrigin('https://evil.com', rules, serves), { allowed: false });
  assert.deepEqual(await decideOrigin('https://storeway.app.evil.com', rules, serves), { allowed: false });
  assert.deepEqual(await decideOrigin('ftp://demo.storeway.app', rules, serves), { allowed: false });
  assert.deepEqual(await decideOrigin('not a url', rules, serves), { allowed: false });
  assert.deepEqual(await decideOrigin(undefined, rules, serves), { allowed: true, credentials: false });
});

it('permissions for domains and scheduler jobs', async () => {
  assert.equal(can('owner', 'domains:manage'), true);
  assert.equal(can('admin', 'domains:manage'), true);
  for (const r of ['editor', 'support', 'viewer']) assert.equal(can(r, 'domains:manage'), false);

  const logs: string[] = [];
  const log = { info: (m: string) => logs.push('i:' + m), error: (m: string) => logs.push('e:' + m) };
  let release!: () => void;
  let calls = 0;
  const slow = guarded('slow', () => { calls++; return new Promise<void>((r) => { release = r; }); }, log);
  const first = slow();
  await slow();                                   // overlapping tick is skipped
  assert.equal(calls, 1);
  release(); await first;
  const second = slow();                          // and it runs again afterwards
  release(); await second;
  assert.equal(calls, 2);
  const boom = guarded('boom', async () => { throw new Error('db down'); }, log);
  await boom();                                    // failures are logged, not thrown
  assert.ok(logs.some((l) => l.startsWith('e:boom failed: db down')));
  assert.ok(JOBS.every((j) => j.path.startsWith('/internal/jobs/') && j.everyMs >= 60_000));
});
