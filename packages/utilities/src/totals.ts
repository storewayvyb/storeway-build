import { MAX_MINOR } from './money';

export interface ShippingRule { flatMinor: number; freeOverMinor: number | null }
export interface Totals { subtotalMinor: number; shippingMinor: number; taxMinor: number; totalMinor: number }

export function shippingFor(subtotalMinor: number, rule: ShippingRule): number {
  if (rule.freeOverMinor !== null && subtotalMinor >= rule.freeOverMinor) return 0;
  return rule.flatMinor;
}

/** Whole minor units only. Refuses totals the database could not hold. Tax comes with the tax module. */
export function computeTotals(
  lines: { unitPriceMinor: number; quantity: number }[],
  rule: ShippingRule,
): { ok: true; totals: Totals } | { ok: false; error: string } {
  let subtotal = 0;
  for (const l of lines) {
    if (!Number.isInteger(l.unitPriceMinor) || l.unitPriceMinor < 0 || !Number.isInteger(l.quantity) || l.quantity < 1) {
      return { ok: false, error: 'Invalid cart line' };
    }
    subtotal += l.unitPriceMinor * l.quantity;
    if (subtotal > MAX_MINOR) return { ok: false, error: 'This order is too large to process online. Please contact the store' };
  }
  const shipping = shippingFor(subtotal, rule);
  const total = subtotal + shipping;
  if (total > MAX_MINOR) return { ok: false, error: 'This order is too large to process online. Please contact the store' };
  return { ok: true, totals: { subtotalMinor: subtotal, shippingMinor: shipping, taxMinor: 0, totalMinor: total } };
}
