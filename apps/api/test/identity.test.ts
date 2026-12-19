import { it } from 'vitest';
import assert from 'node:assert/strict';
import { can, ROLES, PERMISSIONS } from '@storeway/permissions';
import { signAccessToken, verifyAccessToken } from '../src/common/auth/token';
import { getAccessSecret } from '../src/common/auth/secrets';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../src/modules/identity/services/password';
import { generateRefreshToken, hashRefreshToken } from '../src/modules/identity/services/refresh-token';
import { clearRefreshCookie, parseCookies, refreshCookie } from '../src/modules/identity/services/cookies';
import { validateCredentials } from '../src/modules/identity/validators/auth.validators';
import { validateSubdomain } from '../src/modules/stores/validators/subdomain';

const SECRET = 'a'.repeat(40);

it('passwords: hash, verify, reject', async () => {
  const h = await hashPassword('correct horse battery');
  assert.ok(h.startsWith('scrypt$'));
  assert.equal(await verifyPassword('correct horse battery', h), true);
  assert.equal(await verifyPassword('wrong password!!', h), false);
  assert.notEqual(h, await hashPassword('correct horse battery')); // random salt
  assert.equal(await verifyPassword('x', 'garbage'), false);
  assert.equal(await verifyPassword('x', 'scrypt$999999999$8$1$AAAA$AAAA'), false); // absurd cost refused
  await burnPasswordCheck('anything');
});

it('access tokens: valid, tampered, expired, wrong algorithm', () => {
  const now = 1_700_000_000_000;
  const t = signAccessToken('user-1', SECRET, now);
  assert.deepEqual(verifyAccessToken(t, SECRET, now + 1000), { sub: 'user-1' });
  assert.equal(verifyAccessToken(t, 'b'.repeat(40), now + 1000), null);          // wrong secret
  assert.equal(verifyAccessToken(t, SECRET, now + 16 * 60 * 1000), null);         // expired
  const [h, p, s] = t.split('.');
  const evil = Buffer.from(JSON.stringify({ sub: 'admin', use: 'access', iat: 1, exp: 9999999999 })).toString('base64url');
  assert.equal(verifyAccessToken(`${h}.${evil}.${s}`, SECRET, now + 1000), null); // payload swapped
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  assert.equal(verifyAccessToken(`${none}.${p}.`, SECRET, now + 1000), null);     // alg none
  assert.equal(verifyAccessToken(`${h}.${p}.${s.slice(0, -2)}xx`, SECRET, now + 1000), null);
  assert.equal(verifyAccessToken('a.b', SECRET), null);
  assert.equal(verifyAccessToken('', SECRET), null);
  const refreshLike = signAccessToken('u', SECRET, now).replace(/^[^.]+/, h);
  assert.ok(refreshLike);
});

it('secret rules', () => {
  assert.throws(() => getAccessSecret({}));
  assert.throws(() => getAccessSecret({ JWT_ACCESS_SECRET: 'short' }));
  assert.throws(() => getAccessSecret({ JWT_ACCESS_SECRET: 'change-me-' + 'x'.repeat(30), NODE_ENV: 'production' }));
  assert.equal(getAccessSecret({ JWT_ACCESS_SECRET: 'change-me-' + 'x'.repeat(30), NODE_ENV: 'development' }).length, 40);
});

it('refresh tokens and cookies', () => {
  const a = generateRefreshToken(), b = generateRefreshToken();
  assert.notEqual(a, b);
  assert.ok(a.length >= 43);
  assert.equal(hashRefreshToken(a), hashRefreshToken(a));
  assert.notEqual(hashRefreshToken(a), a);
  const c = refreshCookie('tok en', 100, true);
  assert.ok(c.includes('HttpOnly') && c.includes('Secure') && c.includes('SameSite=Lax') && c.includes('Path=/v1/auth'));
  assert.ok(!refreshCookie('t', 100, false).includes('Secure'));
  assert.ok(clearRefreshCookie(false).includes('Max-Age=0'));
  assert.deepEqual(parseCookies('a=1; sw_refresh=tok%20en; b=%E0%A4%A'), { a: '1', sw_refresh: 'tok en' });
  assert.deepEqual(parseCookies(undefined), {});
});

it('validators', () => {
  assert.equal(validateCredentials({ email: ' A@B.com ', password: 'longenough1' }, { requireStrong: true }).ok, true);
  const bad = validateCredentials({ email: 'nope', password: 'short' }, { requireStrong: true });
  assert.ok(!bad.ok && bad.errors.length === 2);
  assert.equal(validateCredentials({ email: 'a@b.com', password: 'short' }, { requireStrong: false }).ok, true); // login does not enforce policy
  const r = validateCredentials({ email: 'A@B.com', password: 'longenough1', name: ' Ada ' }, { requireStrong: true });
  assert.ok(r.ok && r.value.email === 'a@b.com' && r.value.name === 'Ada');
  assert.equal(validateSubdomain('my-shop'), null);
  assert.ok(validateSubdomain('ab'));
  assert.ok(validateSubdomain('-bad'));
  assert.ok(validateSubdomain('a--b'));
  assert.ok(validateSubdomain('Admin'));      // reserved, case-insensitive
  assert.ok(validateSubdomain('has space'));
  assert.ok(validateSubdomain(42));
});

it('permissions: deny by default, least privilege', () => {
  assert.equal(can('owner', 'billing:manage'), true);
  assert.equal(can('admin', 'billing:manage'), false);
  assert.equal(can('admin', 'staff:manage'), true);
  assert.equal(can('editor', 'pages:publish'), true);
  assert.equal(can('editor', 'orders:write'), false);
  assert.equal(can('viewer', 'pages:write'), false);
  assert.equal(can('viewer', 'pages:read'), true);
  assert.equal(can('hacker', 'pages:read'), false);
  assert.equal(can('__proto__', 'pages:read'), false);
  assert.equal(can('constructor', 'pages:read'), false);
  assert.equal(can(undefined, 'pages:read'), false);
  assert.equal(can('owner', 'pages:read'), true);
  assert.equal(can('admin', 'inventory:write'), true);
  assert.equal(can('editor', 'inventory:read'), true);
  assert.equal(can('editor', 'inventory:write'), false);
  assert.equal(can('support', 'inventory:read'), true);
  assert.equal(can('support', 'inventory:write'), false);
  assert.equal(can('viewer', 'inventory:write'), false);
  assert.equal(ROLES.every((r) => PERMISSIONS.every((p) => typeof can(r, p) === 'boolean')), true);
});
