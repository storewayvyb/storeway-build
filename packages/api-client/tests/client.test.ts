import { it } from 'vitest';
import assert from 'node:assert/strict';
import { ApiError, AuthRequiredError, getAccessToken, login, logout, qs, request, safeNext } from '../src/index';

type Call = { url: string; method: string; auth: string | null };
type Reply = { status: number; body?: unknown };

function mockFetch(script: (call: Call) => Reply) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init?: { method?: string; headers?: Record<string, string> }) => {
    const call = { url: String(url), method: init?.method ?? 'GET', auth: init?.headers?.Authorization ?? null };
    calls.push(call);
    const r = script(call);
    return { status: r.status, ok: r.status >= 200 && r.status < 300, json: async () => r.body } as unknown as Response;
  }) as typeof fetch;
  return calls;
}

it('api client: login, refresh-and-retry, errors, helpers', async () => {
  // login keeps the access token in memory and requests carry it
  let calls = mockFetch((c) => {
    if (c.url.endsWith('/auth/login')) return { status: 200, body: { accessToken: 'T1', user: { id: 'u', email: 'a@b.c', name: null } } };
    return { status: 200, body: { ok: true } };
  });
  await login('a@b.c', 'pw');
  assert.equal(getAccessToken(), 'T1');
  await request('/stores');
  assert.equal(calls.at(-1)!.auth, 'Bearer T1');

  // expired token: one refresh, then the call is retried with the new token
  calls = mockFetch((c) => {
    if (c.url.endsWith('/auth/refresh')) return { status: 200, body: { accessToken: 'T2', user: {} } };
    return c.auth === 'Bearer T2' ? { status: 200, body: { data: 1 } } : { status: 401 };
  });
  assert.deepEqual(await request('/stores/x/products'), { data: 1 });
  assert.equal(getAccessToken(), 'T2');
  assert.equal(calls.filter((c) => c.url.endsWith('/auth/refresh')).length, 1);

  // several calls failing at once share ONE refresh
  mockFetch((c) => (c.url.endsWith('/auth/refresh') ? { status: 200, body: { accessToken: 'T3', user: {} } } : c.auth === 'Bearer T3' ? { status: 200, body: 1 } : { status: 401 }));
  calls = mockFetch((c) => (c.url.endsWith('/auth/refresh') ? { status: 200, body: { accessToken: 'T3', user: {} } } : c.auth === 'Bearer T3' ? { status: 200, body: 1 } : { status: 401 }));
  await Promise.all([request('/a'), request('/b'), request('/c')]);
  assert.equal(calls.filter((c) => c.url.endsWith('/auth/refresh')).length, 1);

  // refresh refused: the caller is told to sign in again
  mockFetch(() => ({ status: 401 }));
  await assert.rejects(() => request('/stores'), AuthRequiredError);
  assert.equal(getAccessToken(), null);

  // API errors keep status and the first validation message
  mockFetch(() => ({ status: 400, body: { message: 'Invalid input', errors: ['title is required', 'x'] } }));
  await assert.rejects(() => request('/p', { method: 'POST', body: {} }), (e: unknown) => e instanceof ApiError && e.status === 400 && e.message === 'title is required' && e.errors.length === 2);
  mockFetch(() => ({ status: 409, body: { message: 'A product with this handle already exists' } }));
  await assert.rejects(() => request('/p'), (e: unknown) => e instanceof ApiError && e.status === 409);
  mockFetch(() => ({ status: 500 }));
  await assert.rejects(() => request('/p'), (e: unknown) => e instanceof ApiError && e.message === 'Request failed (500)');

  // 204 has no body
  mockFetch(() => ({ status: 204 }));
  assert.equal(await request('/auth/logout', { method: 'POST' }), undefined);
  await logout();
  assert.equal(getAccessToken(), null);

  // helpers
  assert.equal(qs({ q: 'dress', page: 2, status: '', x: undefined }), '?q=dress&page=2');
  assert.equal(qs({}), '');
  assert.equal(qs({ q: 'a&b=c' }), '?q=a%26b%3Dc');
  assert.equal(safeNext('/stores/1'), '/stores/1');
  for (const bad of ['//evil.com', 'https://evil.com', '/\\evil', '', null, 'stores']) assert.equal(safeNext(bad as string | null), '/');
});
