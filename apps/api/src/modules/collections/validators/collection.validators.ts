import { slugify } from '@storeway/utilities';

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export interface CollectionInput { title: string; handle: string; description: string | null; published: boolean }

export function validateCollection(raw: unknown, partial = false): Checked<Partial<CollectionInput>> {
  const errors: string[] = [];
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Partial<CollectionInput> = {};
  if (!partial || b.title !== undefined) {
    if (typeof b.title !== 'string' || !b.title.trim() || b.title.trim().length > 120) errors.push('title is required (max 120 characters)');
    else out.title = b.title.trim();
  }
  if (b.handle !== undefined) {
    if (typeof b.handle !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(b.handle) || b.handle.length > 80) errors.push('handle may use lowercase letters, numbers and dashes (max 80)');
    else out.handle = b.handle;
  } else if (!partial && out.title) out.handle = slugify(out.title);
  if (b.description !== undefined) {
    if (b.description !== null && (typeof b.description !== 'string' || b.description.length > 2000)) errors.push('description must be text of at most 2000 characters');
    else out.description = (b.description as string | null)?.trim() || null;
  }
  if (b.published !== undefined) {
    if (typeof b.published !== 'boolean') errors.push('published must be true or false');
    else out.published = b.published;
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: out };
}

export function validateProductIds(raw: unknown): Checked<string[]> {
  if (!Array.isArray(raw) || raw.length > 500 || raw.some((x) => typeof x !== 'string' || !x)) {
    return { ok: false, errors: ['productIds must be a list of up to 500 ids'] };
  }
  return { ok: true, value: [...new Set(raw as string[])] };
}
