export interface CartRow {
  itemId: string;
  variantId: string;
  quantity: number;
  /** null when the variant no longer exists */
  variant: null | {
    title: string;
    priceMinor: number;
    trackInventory: boolean;
    allowBackorder: boolean;
    /** onHand minus reserved, added up over all locations */
    freeStock: number;
    image: string | null;
    product: { title: string; handle: string; status: string };
  };
}

export type CartProblem = 'unavailable' | 'out_of_stock' | 'limited' | null;

export interface CartLine {
  itemId: string;
  variantId: string;
  productTitle: string;
  productHandle: string;
  variantTitle: string;
  image: string | null;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  /** most the shopper can buy right now, or null when there is no limit */
  maxQuantity: number | null;
  problem: CartProblem;
}

export interface CartView {
  items: CartLine[];
  itemCount: number;
  subtotalMinor: number;
  canCheckout: boolean;
}

/**
 * What the shopper sees. Prices and stock come from the database every time,
 * so a price changed by the merchant, or a sold-out item, shows up straight away.
 */
export function buildCartView(rows: CartRow[]): CartView {
  const items: CartLine[] = rows.map((r) => {
    const v = r.variant;
    if (!v || v.product.status !== 'active') {
      return {
        itemId: r.itemId, variantId: r.variantId, productTitle: v?.product.title ?? 'Item no longer available',
        productHandle: v?.product.handle ?? '', variantTitle: v?.title ?? '', image: null, quantity: r.quantity,
        unitPriceMinor: 0, lineTotalMinor: 0, maxQuantity: 0, problem: 'unavailable',
      };
    }
    const limited = v.trackInventory && !v.allowBackorder;
    const free = Math.max(0, v.freeStock);
    let problem: CartProblem = null;
    if (limited && free <= 0) problem = 'out_of_stock';
    else if (limited && r.quantity > free) problem = 'limited';
    return {
      itemId: r.itemId, variantId: r.variantId, productTitle: v.product.title, productHandle: v.product.handle,
      variantTitle: v.title, image: v.image, quantity: r.quantity, unitPriceMinor: v.priceMinor,
      lineTotalMinor: v.priceMinor * r.quantity, maxQuantity: limited ? free : null, problem,
    };
  });
  const ok = items.filter((i) => i.problem === null);
  return {
    items,
    itemCount: items.filter((i) => i.problem !== 'unavailable').reduce((n, i) => n + i.quantity, 0),
    subtotalMinor: ok.reduce((n, i) => n + i.lineTotalMinor, 0),
    canCheckout: items.length > 0 && items.every((i) => i.problem === null),
  };
}
