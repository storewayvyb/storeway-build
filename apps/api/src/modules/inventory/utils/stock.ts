export interface Level { onHand: number; reserved: number }

export const available = (l: Level) => l.onHand - l.reserved;

/** Stock can be added freely, but removing it can never cut into units already promised to carts and orders. */
export function planAdjustment(l: Level, delta: number): { ok: true; onHand: number } | { ok: false; error: string } {
  if (!Number.isInteger(delta) || delta === 0) return { ok: false, error: 'delta must be a non-zero whole number' };
  const next = l.onHand + delta;
  if (next < l.reserved) {
    return { ok: false, error: `Only ${available(l)} unit(s) are free to remove. The rest are reserved for open carts or orders` };
  }
  return { ok: true, onHand: next };
}

export const canReserve = (l: Level, qty: number, allowBackorder: boolean) =>
  Number.isInteger(qty) && qty > 0 && (allowBackorder || available(l) >= qty);

export type ReservationStatus = 'active' | 'committed' | 'released' | 'expired';
export type ReservationAction = 'commit' | 'release' | 'expire';

/** A reservation can only be settled once, and only while active. */
export function transition(status: ReservationStatus, action: ReservationAction): ReservationStatus | null {
  if (status !== 'active') return null;
  return action === 'commit' ? 'committed' : action === 'release' ? 'released' : 'expired';
}

export interface LocationLevel { locationId: string; onHand: number; reserved: number; isDefault: boolean }

/** Prefer the default location if it has enough free stock, otherwise the location with the most free stock. */
export function pickLocation(levels: LocationLevel[], qty: number, allowBackorder: boolean): string | null {
  if (!levels.length) return null;
  const enough = levels.filter((l) => available(l) >= qty);
  if (enough.length) {
    return (enough.find((l) => l.isDefault) ?? [...enough].sort((a, b) => available(b) - available(a))[0]).locationId;
  }
  if (!allowBackorder) return null;
  return (levels.find((l) => l.isDefault) ?? levels[0]).locationId;
}
