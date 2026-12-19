import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';

type Scrypt = (pw: string, salt: Buffer, keylen: number, opts: { N: number; r: number; p: number }) => Promise<Buffer>;
const scrypt: Scrypt = (pw, salt, keylen, opts) =>
  new Promise((resolve, reject) => scryptCb(pw, salt, keylen, opts, (e, key) => (e ? reject(e) : resolve(key))));

const N = 2 ** 14;
const R = 8;
const P = 1;
const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [n, r, p] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  if (![n, r, p].every((x) => Number.isInteger(x) && x > 0) || n > 2 ** 15 || r > 16 || p > 4) return false;
  try {
    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    if (!salt.length || !expected.length) return false;
    const key = await scrypt(password, salt, expected.length, { N: n, r, p });
    return key.length === expected.length && timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

let dummy: Promise<string> | null = null;
/** Spend the same time as a real check, so "no such user" and "wrong password" look alike. */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummy ??= hashPassword('storeway-dummy-password');
  await verifyPassword(password, await dummy);
}
