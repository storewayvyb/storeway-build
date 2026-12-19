export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const MAX_LINE_QUANTITY = 99;
export const MAX_CART_LINES = 50;

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;

export function validateAddItem(raw: unknown): Checked<{ variantId: string; quantity: number }> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];
  if (!isId(b.variantId)) errors.push('variantId is required');
  const quantity = b.quantity === undefined ? 1 : b.quantity;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
    errors.push(`quantity must be a whole number from 1 to ${MAX_LINE_QUANTITY}`);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: { variantId: b.variantId as string, quantity: quantity as number } };
}

/** 0 removes the line. */
export function validateSetQuantity(raw: unknown): Checked<number> {
  const q = (raw as { quantity?: unknown } | null)?.quantity;
  if (typeof q !== 'number' || !Number.isInteger(q) || q < 0 || q > MAX_LINE_QUANTITY) {
    return { ok: false, errors: [`quantity must be a whole number from 0 to ${MAX_LINE_QUANTITY}`] };
  }
  return { ok: true, value: q };
}
