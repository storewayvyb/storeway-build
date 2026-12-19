export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const ADJUST_REASONS = ['received', 'adjustment', 'damaged', 'returned', 'correction'] as const;
export type AdjustReason = (typeof ADJUST_REASONS)[number];

export interface AdjustInput {
  locationId?: string;
  delta: number;
  reason: AdjustReason;
  note: string | null;
  idempotencyKey?: string;
}

export function validateAdjust(raw: unknown): Checked<AdjustInput> {
  const errors: string[] = [];
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const delta = b.delta;
  if (typeof delta !== 'number' || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1_000_000) {
    errors.push('delta must be a non-zero whole number (max 1,000,000)');
  }
  if (!ADJUST_REASONS.includes(b.reason as AdjustReason)) errors.push(`reason must be one of: ${ADJUST_REASONS.join(', ')}`);
  let note: string | null = null;
  if (b.note !== undefined && b.note !== null) {
    if (typeof b.note !== 'string' || b.note.length > 200) errors.push('note must be text of at most 200 characters');
    else note = b.note.trim() || null;
  }
  let idempotencyKey: string | undefined;
  if (b.idempotencyKey !== undefined) {
    if (typeof b.idempotencyKey !== 'string' || b.idempotencyKey.length < 8 || b.idempotencyKey.length > 100) errors.push('idempotencyKey must be 8 to 100 characters');
    else idempotencyKey = b.idempotencyKey;
  }
  let locationId: string | undefined;
  if (b.locationId !== undefined) {
    if (typeof b.locationId !== 'string' || !b.locationId) errors.push('locationId must be text');
    else locationId = b.locationId;
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { locationId, delta: delta as number, reason: b.reason as AdjustReason, note, idempotencyKey } };
}
