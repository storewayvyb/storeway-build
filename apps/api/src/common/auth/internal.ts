import { timingSafeEqual } from 'node:crypto';

type Env = Record<string, string | undefined>;

/** The shared secret between the API, the storefront and the edge server. Same rules as the signing secret. */
export function getInternalKey(env: Env = process.env): string {
  const v = env.INTERNAL_API_KEY;
  if (!v) throw new Error('INTERNAL_API_KEY is not set');
  if (v.length < 32) throw new Error('INTERNAL_API_KEY must be at least 32 characters');
  if (env.NODE_ENV === 'production' && v.includes('change-me')) throw new Error('INTERNAL_API_KEY is still the placeholder value');
  return v;
}

/** Constant-time comparison, so the key cannot be guessed from response times. */
export function keysMatch(given: string | undefined, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
