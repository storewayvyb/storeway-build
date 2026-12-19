export const ORDER_STATUSES = ['pending_payment', 'confirmed', 'fulfilled', 'delivered', 'cancelled', 'expired'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type OrderAction = 'confirm' | 'fulfill' | 'deliver' | 'cancel' | 'expire';

const NEXT: Record<OrderStatus, Partial<Record<OrderAction, OrderStatus>>> = {
  pending_payment: { confirm: 'confirmed', cancel: 'cancelled', expire: 'expired' },
  confirmed: { fulfill: 'fulfilled', cancel: 'cancelled' },
  fulfilled: { deliver: 'delivered' },
  delivered: {},
  cancelled: {},
  expired: {},
};

/**
 * The only allowed moves. Everything else is refused, so an order can never be paid twice,
 * shipped after cancelling, or revived after it expired.
 */
export function orderTransition(status: string, action: OrderAction): OrderStatus | null {
  if (!Object.prototype.hasOwnProperty.call(NEXT, status)) return null;
  return NEXT[status as OrderStatus][action] ?? null;
}

/** Stock has already left the shelf once an order is confirmed, so cancelling it must put stock back. */
export const needsRestockOnCancel = (status: string) => status === 'confirmed';
