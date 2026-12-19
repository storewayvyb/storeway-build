import type { PageDocument } from '@storeway/builder-sdk';
import type { ShopProduct } from '@storeway/api-client';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1';

export interface PublishedPage {
  document: PageDocument;
  data: Record<string, unknown>;
}

/** Loads the live (published) page version for a store. Drafts are never served here. */
export async function loadPublishedPage(tenant: string, handle: string): Promise<PublishedPage | null> {
  const url = `${API}/storefront/${encodeURIComponent(tenant)}/pages/${encodeURIComponent(handle)}`;
  const res = await fetch(url, { next: { revalidate: 60, tags: [`page:${tenant}:${handle}`] } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storefront API error ${res.status}`);
  return (await res.json()) as PublishedPage;
}

/** One live product. Stock status is cached for a short time only. */
export async function loadProduct(tenant: string, handle: string): Promise<ShopProduct | null> {
  const url = `${API}/storefront/${encodeURIComponent(tenant)}/products/${encodeURIComponent(handle)}`;
  const res = await fetch(url, { next: { revalidate: 30, tags: [`product:${tenant}:${handle}`] } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storefront API error ${res.status}`);
  return (await res.json()) as ShopProduct;
}
