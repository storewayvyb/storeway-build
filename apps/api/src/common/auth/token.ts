import { createHmac, timingSafeEqual } from 'node:crypto';

export const ACCESS_TTL_SECONDS = 15 * 60;

const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
const mac = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest();

/** Standard HS256 JWT with a short lifetime. Only the user id is inside. */
export function signAccessToken(userId: string, secret: string, now = Date.now(), ttl = ACCESS_TTL_SECONDS): string {
  const iat = Math.floor(now / 1000);
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ sub: userId, use: 'access', iat, exp: iat + ttl });
  const sig = mac(`${head}.${body}`, secret).toString('base64url');
  return `${head}.${body}.${sig}`;
}

/** Returns the claims, or null for anything wrong: bad shape, other algorithm, bad signature, expired. */
export function verifyAccessToken(token: string, secret: string, now = Date.now()): { sub: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  try {
    const header = JSON.parse(Buffer.from(head, 'base64url').toString('utf8')) as { alg?: unknown; typ?: unknown };
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null; // never trust the token to pick its algorithm
    const expected = mac(`${head}.${body}`, secret);
    const given = Buffer.from(sig, 'base64url');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const c = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Record<string, unknown>;
    const nowSec = Math.floor(now / 1000);
    if (c.use !== 'access' || typeof c.sub !== 'string' || !c.sub) return null;
    if (typeof c.exp !== 'number' || c.exp <= nowSec) return null;
    if (typeof c.iat !== 'number' || c.iat > nowSec + 60) return null;
    return { sub: c.sub };
  } catch {
    return null;
  }
}
