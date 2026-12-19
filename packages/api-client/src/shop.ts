export interface ShopCartLine {
  itemId: string; variantId: string; productTitle: string; productHandle: string; variantTitle: string;
  image: string | null; quantity: number; unitPriceMinor: number; lineTotalMinor: number;
  maxQuantity: number | null; problem: 'unavailable' | 'out_of_stock' | 'limited' | null;
}

export interface ShopCart {
  items: ShopCartLine[]; itemCount: number; subtotalMinor: number; canCheckout: boolean;
  currency: string; codEnabled: boolean; shippingFlatMinor: number; freeShippingOverMinor: number | null;
}

export interface ShopAddress {
  name: string; phone: string; line1: string; line2?: string; city: string; state: string; postalCode?: string; country?: string;
}

export interface ShopCheckoutBody {
  email: string; address: ShopAddress; paymentMethod: 'cod' | 'bank_transfer'; note?: string; idempotencyKey?: string;
}

export interface ShopReceipt {
  orderNumber: number; status: string; paymentMethod: string; paymentStatus: string; currency: string;
  subtotalMinor: number; shippingMinor: number; totalMinor: number; email: string; replayed: boolean;
  items: { title: string; variantTitle: string; quantity: number; unitPriceMinor: number; lineTotalMinor: number }[];
}

export interface ShopProduct {
  title: string; handle: string; description: string | null; vendor: string | null;
  options: { name: string; values: string[] }[]; images: { url: string; alt: string }[];
  variants: { id: string; title: string; optionValues: Record<string, string>; priceMinor: number; compareAtPriceMinor: number | null; price: string; available: boolean }[];
}

export class ShopError extends Error {
  status: number;
  errors: string[];

  constructor(status: number, message: string, errors: string[] = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Shopper-side client for one store. No sign-in: the cart token is kept in the browser and
 * recreated if the server no longer knows it.
 */
export function createShop(tenant: string, opts: { baseUrl?: string; storage?: Store } = {}) {
  const base = (opts.baseUrl ?? (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined) ?? 'http://localhost:4000/v1').replace(/\/+$/, '');
  const root = `${base}/storefront/${encodeURIComponent(tenant)}`;
  const key = `sw-cart:${tenant}`;
  const storage = opts.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);

  async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const res = await fetch(`${root}${path}`, {
      method: init.method ?? 'GET',
      headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      let errors: string[] = [];
      try {
        const d = (await res.json()) as { message?: string | string[]; errors?: string[] };
        errors = d.errors ?? [];
        message = errors[0] ?? (Array.isArray(d.message) ? d.message[0] : d.message) ?? message;
      } catch { /* keep default */ }
      throw new ShopError(res.status, message, errors);
    }
    return (await res.json()) as T;
  }

  async function createCart(): Promise<string> {
    const { token } = await call<{ token: string }>('/carts', { method: 'POST' });
    try { storage?.setItem(key, token); } catch { /* private mode */ }
    return token;
  }

  async function token(): Promise<string> {
    let stored: string | null = null;
    try { stored = storage?.getItem(key) ?? null; } catch { /* private mode */ }
    return stored ?? createCart();
  }

  /** If the stored cart is gone (expired, store reset), start a fresh one and try once more. */
  async function withCart<T>(fn: (t: string) => Promise<T>): Promise<T> {
    try {
      return await fn(await token());
    } catch (e) {
      if (e instanceof ShopError && e.status === 404) {
        try { storage?.removeItem(key); } catch { /* ignore */ }
        return fn(await createCart());
      }
      throw e;
    }
  }

  return {
    cart: () => withCart((t) => call<ShopCart>(`/carts/${t}`)),
    add: (variantId: string, quantity = 1) => withCart((t) => call<ShopCart>(`/carts/${t}/items`, { method: 'POST', body: { variantId, quantity } })),
    setQuantity: (itemId: string, quantity: number) => withCart((t) => call<ShopCart>(`/carts/${t}/items/${encodeURIComponent(itemId)}`, { method: 'PATCH', body: { quantity } })),
    remove: (itemId: string) => withCart((t) => call<ShopCart>(`/carts/${t}/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' })),
    /** Places the order. The cart token is forgotten afterwards, so the next visit starts empty. */
    async checkout(body: ShopCheckoutBody): Promise<ShopReceipt> {
      const t = await token();
      const receipt = await call<ShopReceipt>('/checkout', { method: 'POST', body: { ...body, cartToken: t } });
      try { storage?.removeItem(key); } catch { /* ignore */ }
      return receipt;
    },
    product: (handle: string) => call<ShopProduct>(`/products/${encodeURIComponent(handle)}`),
  };
}
