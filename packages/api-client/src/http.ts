import { getApiUrl } from './config';
import { AuthRequiredError, getAccessToken, refreshSession } from './session';

export class ApiError extends Error {
  status: number;
  errors: string[];

  constructor(status: number, message: string, errors: string[] = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

/**
 * Calls the API as the signed-in user. If the access token has expired it is renewed from the
 * refresh cookie and the call is retried once; if that fails the caller gets AuthRequiredError.
 */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const send = () => {
    const token = getAccessToken();
    return fetch(`${getApiUrl()}${path}`, {
      method: opts.method ?? 'GET',
      credentials: 'include',
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  };
  let res = await send();
  if (res.status === 401 && (await refreshSession())) res = await send();
  if (res.status === 401) throw new AuthRequiredError();
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let errors: string[] = [];
    try {
      const data = (await res.json()) as { message?: string | string[]; errors?: string[]; code?: string };
      errors = data.errors ?? [];
      if (res.status === 403 && data.code === 'email_not_verified' && typeof window !== 'undefined') window.location.assign('/verify-email');
      message = errors[0] ?? (Array.isArray(data.message) ? data.message[0] : data.message) ?? message;
    } catch { /* keep default */ }
    throw new ApiError(res.status, message, errors);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** ?a=1&b=2 from an object, skipping empty values. */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
}
