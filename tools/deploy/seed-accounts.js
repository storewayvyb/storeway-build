'use strict';
// Creates the admin login plus a vendor (with a demo store) and a customer. Safe to run again:
// existing accounts are left alone.  Reset the vendor/customer passwords with: --reset
//   node tools/deploy/seed-accounts.js
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '../..');
const ENV = path.join(ROOT, '.env');
let text = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : '';
const get = (k) => { const m = text.match(new RegExp('^\\s*' + k + '\\s*=\\s*(.*?)\\s*$', 'm')); return m ? m[1].replace(/^(['"])(.*)\1$/, '$2') : ''; };
const set = (k, v) => { text = text.split('\n').filter((l) => !new RegExp('^\\s*' + k + '\\s*=').test(l)).join('\n').replace(/\n*$/, '\n') + k + '=' + v + '\n'; };
const pass = () => crypto.randomBytes(9).toString('base64url');
const hash = (pw) => { // same format as the API's password.ts
  const salt = crypto.randomBytes(16);
  return ['scrypt', 16384, 8, 1, salt.toString('base64'), crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString('base64')].join('$');
};
const show = (role, url, email, pw) => console.log(`\n${role}\n  Sign in:  ${url}\n  Email:    ${email}\n  Password: ${pw}`);

if (!get('ADMIN_EMAIL')) set('ADMIN_EMAIL', 'admin@shawcrosscargo.com');
if (!get('ADMIN_PASSWORD')) set('ADMIN_PASSWORD', pass());
if (!get('INTERNAL_API_KEY')) set('INTERNAL_API_KEY', crypto.randomBytes(32).toString('hex'));
if (get('JWT_ACCESS_SECRET').length < 32) set('JWT_ACCESS_SECRET', crypto.randomBytes(32).toString('hex'));
fs.writeFileSync(ENV, text, { mode: 0o600 });
show('ADMIN', '/admin/login', get('ADMIN_EMAIL'), get('ADMIN_PASSWORD'));

process.env.DATABASE_URL ||= get('DATABASE_URL');
if (!process.env.DATABASE_URL) { console.error('\nVendor and customer NOT created: DATABASE_URL is missing from .env'); process.exit(1); }
const { PrismaClient } = require(require.resolve('@prisma/client', { paths: [path.join(ROOT, 'packages/database'), ROOT] }));
const db = new PrismaClient();
const reset = process.argv.includes('--reset');
async function user(role, url, email, name) {
  const found = await db.user.findUnique({ where: { email } });
  if (found && !reset) { console.log(`\n${role}\n  ${email} already exists, left unchanged (run with --reset for a new password)`); return found; }
  const pw = pass(), passwordHash = hash(pw);
  const u = found
    ? await db.user.update({ where: { email }, data: { passwordHash, failedLogins: 0, lockedUntil: null, emailVerifiedAt: found.emailVerifiedAt ?? new Date() } })
    : await db.user.create({ data: { email, name, passwordHash, emailVerifiedAt: new Date() } });
  show(role, url, email, pw);
  return u;
}
(async () => {
  const v = await user('VENDOR', '/vendor/login', 'vendor@shawcrosscargo.com', 'Demo Vendor');
  const store = await db.store.upsert({ where: { subdomain: 'demo' }, update: {}, create: { name: 'Demo Store', subdomain: 'demo' } });
  await db.storeMember.upsert({ where: { storeId_userId: { storeId: store.id, userId: v.id } }, update: {}, create: { storeId: store.id, userId: v.id, role: 'owner' } });
  await user('CUSTOMER', '/account', 'customer@shawcrosscargo.com', 'Demo Customer');
  console.log('\nSave these now. Vendor and customer passwords are not shown again.');
})().catch((e) => {
  console.error('\nVendor and customer NOT created:', e.code === 'P2021' ? 'the database tables do not exist yet. Import storeway-database.sql in phpMyAdmin, then run this again.' : e.message);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
