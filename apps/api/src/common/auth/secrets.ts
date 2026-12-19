/** Fails fast at startup instead of running with a weak or placeholder signing secret. */
export function getAccessSecret(env: Record<string, string | undefined> = process.env): string {
  const v = env.JWT_ACCESS_SECRET;
  if (!v) throw new Error('JWT_ACCESS_SECRET is not set');
  if (v.length < 32) throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
  if (env.NODE_ENV === 'production' && v.includes('change-me')) {
    throw new Error('JWT_ACCESS_SECRET is still the placeholder value');
  }
  return v;
}
