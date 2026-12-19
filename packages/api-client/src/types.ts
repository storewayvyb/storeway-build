export interface StoreSummary { id: string; name: string; subdomain: string; currency: string; role: string }
export interface Paged<T> { items: T[]; total: number; page: number; limit: number }

export interface ProductListItem {
  id: string; title: string; handle: string; status: string; vendor: string | null; updatedAt: string;
  image: string | null; variantCount: number; minPriceMinor: number | null; maxPriceMinor: number | null;
}
export interface StockLine { locationId: string; location: string; onHand: number; reserved: number; available: number }
export interface VariantDetail {
  id: string; productId: string; sku: string | null; title: string; optionValues: Record<string, string>;
  priceMinor: number; compareAtPriceMinor: number | null; weightGrams: number | null; barcode: string | null;
  trackInventory: boolean; allowBackorder: boolean; position: number; stock: StockLine[];
}
export interface ProductDetail {
  id: string; title: string; handle: string; description: string | null; status: string; vendor: string | null;
  tags: string[]; options: { name: string; values: string[] }[];
  images: { id: string; url: string; alt: string; position: number }[];
  variants: VariantDetail[]; createdAt: string; updatedAt: string;
}
export interface CollectionSummary { id: string; title: string; handle: string; description: string | null; published: boolean; productCount: number }
export interface CollectionDetail {
  id: string; title: string; handle: string; description: string | null; published: boolean;
  products: { id: string; title: string; handle: string; status: string; position: number }[];
}
export interface LocationRow { id: string; name: string; isDefault: boolean; active: boolean }
export interface InventoryRow {
  variantId: string; productId: string; productTitle: string; variantTitle: string; sku: string | null;
  trackInventory: boolean; onHand: number; reserved: number; available: number;
}
export interface Movement {
  id: string; variantId: string; delta: number; onHandAfter: number; reason: string;
  reference: string | null; note: string | null; createdAt: string;
}
export interface AdjustBody { delta: number; reason: string; note?: string; locationId?: string; idempotencyKey?: string }

export interface OrderListItem {
  id: string; number: number; status: string; paymentStatus: string; paymentMethod: string; email: string;
  totalMinor: number; currency: string; createdAt: string; itemCount: number;
}
export interface OrderItemRow {
  id: string; title: string; variantTitle: string; sku: string | null; imageUrl: string | null;
  quantity: number; unitPriceMinor: number; lineTotalMinor: number;
}
export interface OrderEventRow { id: string; type: string; detail: Record<string, unknown> | null; actorId: string | null; createdAt: string }
export interface OrderDetail {
  id: string; number: number; status: string; paymentStatus: string; paymentMethod: string; currency: string;
  subtotalMinor: number; shippingMinor: number; taxMinor: number; totalMinor: number; email: string; phone: string;
  shippingAddress: { name: string; phone: string; line1: string; line2: string | null; city: string; state: string; postalCode: string | null; country: string };
  note: string | null; createdAt: string; items: OrderItemRow[]; events: OrderEventRow[];
}
export interface CheckoutSettings { currency: string; shippingFlatMinor: number; freeShippingOverMinor: number | null; codEnabled: boolean }

export interface DnsRecord { type: 'TXT' | 'CNAME' | 'A'; name: string; host: string; value: string; note?: string }
export interface DomainRow {
  id: string; hostname: string; status: 'pending' | 'verified' | 'active'; isPrimary: boolean; sslReady: boolean;
  message: string | null; verifiedAt: string | null; activeAt: string | null; lastCheckedAt: string | null; records: DnsRecord[];
}
export interface DomainsOverview { defaultHost: string; cnameTarget: string; domains: DomainRow[] }
