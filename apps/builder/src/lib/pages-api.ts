import type { PageDocument } from '@storeway/builder-sdk';
import { API_URL as API, AuthRequiredError, getAccessToken, refreshSession } from './auth';

export class ConflictError extends Error {}

export interface PageRecord {
  id: string;
  title: string;
  handle: string;
  type: string;
  document: PageDocument;
  updatedAt: string;
  publishedVersionId: string | null;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const send = () => {
    const token = getAccessToken();
    return fetch(`${API}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
      credentials: 'include',
    });
  };
  let res = await send();
  // expired or missing access token: get a new one from the refresh cookie and retry once
  if (res.status === 401 && (await refreshSession())) res = await send();
  if (res.status === 401) throw new AuthRequiredError();
  if (res.status === 409) throw new ConflictError('The page was changed somewhere else');
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string; errors?: string[] };
      message = body.errors?.length ? `${body.message ?? 'Invalid'}: ${body.errors.slice(0, 3).join('; ')}` : body.message ?? message;
    } catch { /* keep the default message */ }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const getPage = (storeId: string, pageId: string) =>
  call<PageRecord>(`/stores/${encodeURIComponent(storeId)}/pages/${encodeURIComponent(pageId)}`);

export const saveDraft = (storeId: string, pageId: string, document: PageDocument, baseUpdatedAt: string) =>
  call<{ updatedAt: string }>(`/stores/${encodeURIComponent(storeId)}/pages/${encodeURIComponent(pageId)}/draft`, {
    method: 'PUT',
    body: JSON.stringify({ document, baseUpdatedAt }),
  });

export const publishPage = (storeId: string, pageId: string) =>
  call<{ versionId: string; number: number }>(
    `/stores/${encodeURIComponent(storeId)}/pages/${encodeURIComponent(pageId)}/publish`,
    { method: 'POST' },
  );
