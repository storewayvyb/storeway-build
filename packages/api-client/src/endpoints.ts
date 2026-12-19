import { qs, request } from './http';
import type {
  AdjustBody, CheckoutSettings, CollectionDetail, DomainRow, DomainsOverview, OrderDetail, OrderListItem, CollectionSummary, InventoryRow, LocationRow, Movement, Paged,
  ProductDetail, ProductListItem, StoreSummary,
} from './types';

const s = (storeId: string) => `/stores/${encodeURIComponent(storeId)}`;

export const stores = {
  list: () => request<StoreSummary[]>('/stores'),
  create: (body: { name: string; subdomain: string }) => request<StoreSummary>('/stores', { method: 'POST', body }),
};

export const products = {
  list: (storeId: string, q: { page?: number; limit?: number; q?: string; status?: string } = {}) =>
    request<Paged<ProductListItem>>(`${s(storeId)}/products${qs(q)}`),
  get: (storeId: string, id: string) => request<ProductDetail>(`${s(storeId)}/products/${encodeURIComponent(id)}`),
  create: (storeId: string, body: unknown) =>
    request<{ id: string; handle: string }>(`${s(storeId)}/products`, { method: 'POST', body }),
  update: (storeId: string, id: string, body: unknown) =>
    request<ProductDetail>(`${s(storeId)}/products/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  archive: (storeId: string, id: string) =>
    request<{ id: string; status: string }>(`${s(storeId)}/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addVariant: (storeId: string, id: string, body: unknown) =>
    request<{ id: string }>(`${s(storeId)}/products/${encodeURIComponent(id)}/variants`, { method: 'POST', body }),
  updateVariant: (storeId: string, id: string, variantId: string, body: unknown) =>
    request<{ id: string }>(`${s(storeId)}/products/${encodeURIComponent(id)}/variants/${encodeURIComponent(variantId)}`, { method: 'PATCH', body }),
  removeVariant: (storeId: string, id: string, variantId: string) =>
    request<{ id: string; deleted: boolean }>(`${s(storeId)}/products/${encodeURIComponent(id)}/variants/${encodeURIComponent(variantId)}`, { method: 'DELETE' }),
};

export const collections = {
  list: (storeId: string) => request<CollectionSummary[]>(`${s(storeId)}/collections`),
  get: (storeId: string, id: string) => request<CollectionDetail>(`${s(storeId)}/collections/${encodeURIComponent(id)}`),
  create: (storeId: string, body: { title: string; published?: boolean }) =>
    request<CollectionSummary>(`${s(storeId)}/collections`, { method: 'POST', body }),
  update: (storeId: string, id: string, body: { title?: string; description?: string | null; published?: boolean }) =>
    request<CollectionDetail>(`${s(storeId)}/collections/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  remove: (storeId: string, id: string) =>
    request<{ id: string; deleted: boolean }>(`${s(storeId)}/collections/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setProducts: (storeId: string, id: string, productIds: string[]) =>
    request<CollectionDetail>(`${s(storeId)}/collections/${encodeURIComponent(id)}/products`, { method: 'PUT', body: { productIds } }),
};

export const inventory = {
  locations: (storeId: string) => request<LocationRow[]>(`${s(storeId)}/inventory/locations`),
  overview: (storeId: string, q: { page?: number; limit?: number; q?: string } = {}) =>
    request<Paged<InventoryRow>>(`${s(storeId)}/inventory/overview${qs(q)}`),
  adjust: (storeId: string, variantId: string, body: AdjustBody) =>
    request<{ movement: Movement; replayed: boolean }>(`${s(storeId)}/inventory/variants/${encodeURIComponent(variantId)}/adjust`, { method: 'POST', body }),
  movements: (storeId: string, q: { variantId?: string; limit?: number } = {}) =>
    request<Movement[]>(`${s(storeId)}/inventory/movements${qs(q)}`),
};

const orderPath = (storeId: string, id: string) => `${s(storeId)}/orders/${encodeURIComponent(id)}`;

export const orders = {
  list: (storeId: string, q: { page?: number; limit?: number; status?: string; q?: string } = {}) =>
    request<Paged<OrderListItem>>(`${s(storeId)}/orders${qs(q)}`),
  get: (storeId: string, id: string) => request<OrderDetail>(orderPath(storeId, id)),
  markPaid: (storeId: string, id: string) => request<OrderDetail>(`${orderPath(storeId, id)}/mark-paid`, { method: 'POST' }),
  fulfill: (storeId: string, id: string) => request<OrderDetail>(`${orderPath(storeId, id)}/fulfill`, { method: 'POST' }),
  deliver: (storeId: string, id: string) => request<OrderDetail>(`${orderPath(storeId, id)}/deliver`, { method: 'POST' }),
  cancel: (storeId: string, id: string, reason?: string) =>
    request<OrderDetail>(`${orderPath(storeId, id)}/cancel`, { method: 'POST', body: { reason } }),
};

export const settings = {
  checkout: (storeId: string) => request<CheckoutSettings>(`${s(storeId)}/settings/checkout`),
  updateCheckout: (storeId: string, body: Partial<Omit<CheckoutSettings, 'currency'>>) =>
    request<CheckoutSettings>(`${s(storeId)}/settings/checkout`, { method: 'PATCH', body }),
};

const domainPath = (storeId: string, id: string) => `${s(storeId)}/domains/${encodeURIComponent(id)}`;

export const domains = {
  list: (storeId: string) => request<DomainsOverview>(`${s(storeId)}/domains`),
  add: (storeId: string, hostname: string) => request<DomainRow>(`${s(storeId)}/domains`, { method: 'POST', body: { hostname } }),
  verify: (storeId: string, id: string) => request<DomainRow>(`${domainPath(storeId, id)}/verify`, { method: 'POST' }),
  makePrimary: (storeId: string, id: string) => request<DomainsOverview>(`${domainPath(storeId, id)}/primary`, { method: 'POST' }),
  remove: (storeId: string, id: string) => request<{ id: string; deleted: boolean }>(domainPath(storeId, id), { method: 'DELETE' }),
};
