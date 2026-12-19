/** The public address of the site, used in links inside emails. */
export function publicUrl(env: Record<string, string | undefined> = process.env): string {
  const v = env.PUBLIC_URL || (env.API_BASE_URL ?? '').replace(/\/api\/?$/, '') || (env.CORS_ORIGINS ?? '').split(',')[0] || 'http://localhost:3000';
  return v.trim().replace(/\/+$/, '');
}
