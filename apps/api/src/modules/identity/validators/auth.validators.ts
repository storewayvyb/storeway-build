export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCredentials(
  body: { email?: unknown; password?: unknown; name?: unknown },
  opts: { requireStrong: boolean },
): Result<{ email: string; password: string; name?: string }> {
  const errors: string[] = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || email.length > 254 || !EMAIL.test(email)) errors.push('A valid email is required');
  if (!password || password.length > 128) errors.push('Password is required (max 128 characters)');
  else if (opts.requireStrong && password.length < 10) errors.push('Password must be at least 10 characters');
  let name: string | undefined;
  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length > 80) errors.push('Name must be at most 80 characters');
    else name = body.name.trim() || undefined;
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: { email, password, name } };
}
