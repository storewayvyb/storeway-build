import { safeNext, stores } from '@storeway/api-client';

/** Where to send a vendor after signing in: their store dashboard when they have exactly one. */
export async function afterLogin(next: string | null): Promise<string> {
  const target = safeNext(next);
  if (target !== '/') return target;
  try {
    const list = await stores.list();
    if (list.length === 1) return `/stores/${list[0].id}`;
  } catch { /* fall through to the store list */ }
  return '/stores';
}
