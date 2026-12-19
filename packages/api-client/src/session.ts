import { getApiUrl } from './config';

export class AuthRequiredError extends Error {
  constructor() {
    super('Please sign in');
  }
}

export interface SessionUser { id: string; email: string; name: string | null; emailVerified?: boolean }

// The short-lived access token stays in memory only. The refresh token is an HttpOnly cookie
// the browser sends by itself, so page scripts can never read it.
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export const getAccessToken = () => accessToken;

async function authCall(path: string, body?: unknown): Promise<{ accessToken: string; user: SessionUser; verificationRequired?: boolean } | null> {
  const res = await fetch(`${getApiUrl()}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 401) return null;
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { message?: string; errors?: string[] };
      message = data.errors?.[0] ?? data.message ?? message;
    } catch { /* keep default */ }
    throw new Error(message);
  }
  return (await res.json()) as { accessToken: string; user: SessionUser; verificationRequired?: boolean };
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const data = await authCall('/auth/login', { email, password });
  if (!data) throw new Error('Invalid email or password');
  accessToken = data.accessToken;
  return data.user;
}

export async function register(input: { email: string; password: string; name?: string }): Promise<SessionUser & { verificationRequired: boolean }> {
  const data = await authCall('/auth/register', input);
  if (!data) throw new Error('Could not create your account');
  accessToken = data.accessToken;
  return { ...data.user, verificationRequired: !!data.verificationRequired };
}

/** Trades the cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= authCall('/auth/refresh')
    .then((data) => {
      accessToken = data?.accessToken ?? null;
      return !!data;
    })
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function logout(): Promise<void> {
  accessToken = null;
  await fetch(`${getApiUrl()}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => undefined);
}

/** Only same-site paths, so a crafted ?next= cannot send people to another site. */
export function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';
}
