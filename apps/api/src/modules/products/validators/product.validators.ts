import { MAX_MINOR, slugify } from '@storeway/utilities';
import { MAX_VARIANTS, comboKey, isValidCombination, validateOptions } from '../utils/variants';
import type { OptionDef } from '../utils/variants';

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const PRODUCT_STATUSES = ['draft', 'active', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

const SKU = /^[A-Za-z0-9._-]{1,64}$/;
const MAX_STOCK = 1_000_000;

export interface VariantInput {
  sku: string | null;
  optionValues: Record<string, string>;
  priceMinor: number;
  compareAtPriceMinor: number | null;
  weightGrams: number | null;
  barcode: string | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  initialStock: number;
}

export interface ProductInput {
  title: string;
  handle?: string;
  description: string | null;
  status: ProductStatus;
  vendor: string | null;
  tags: string[];
  options: OptionDef[];
  variants: VariantInput[];
  images: { url: string; alt: string }[];
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const text = (v: unknown, max: number, label: string, errors: string[], required = false): string | null => {
  if (v === undefined || v === null || v === '') {
    if (required) errors.push(`${label} is required`);
    return null;
  }
  if (typeof v !== 'string' || v.trim().length > max) {
    errors.push(`${label} must be text of at most ${max} characters`);
    return null;
  }
  return v.trim();
};

function parseImages(raw: unknown, errors: string[]): { url: string; alt: string }[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 20) {
    errors.push('images must be a list of at most 20');
    return [];
  }
  const out: { url: string; alt: string }[] = [];
  raw.forEach((img, i) => {
    let ok = false;
    try {
      const u = new URL(String(img?.url));
      ok = u.protocol === 'https:' && String(img.url).length <= 2048;
    } catch { /* invalid */ }
    if (!ok) errors.push(`image ${i + 1}: url must be a valid https address`);
    const alt = typeof img?.alt === 'string' ? img.alt.trim() : '';
    if (alt.length > 200) errors.push(`image ${i + 1}: alt text is too long`);
    if (ok) out.push({ url: String(img.url), alt });
  });
  return out;
}

function parseTags(raw: unknown, errors: string[]): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 20) {
    errors.push('tags must be a list of at most 20');
    return [];
  }
  const tags = new Set<string>();
  for (const t of raw) {
    const tag = typeof t === 'string' ? t.trim().toLowerCase() : '';
    if (!tag || tag.length > 40) errors.push('each tag must be 1 to 40 characters');
    else tags.add(tag);
  }
  return [...tags];
}

/** Price/sku/etc. fields shared by create and patch. `partial` skips required checks. */
function parseVariantFields(raw: Record<string, unknown>, partial: boolean, errors: string[], label: string) {
  const out: Partial<VariantInput> = {};
  if (!partial || raw.priceMinor !== undefined) {
    if (!isInt(raw.priceMinor) || raw.priceMinor < 0 || raw.priceMinor > MAX_MINOR) errors.push(`${label}: priceMinor must be a whole number from 0 to ${MAX_MINOR}`);
    else out.priceMinor = raw.priceMinor;
  }
  if (raw.compareAtPriceMinor !== undefined) {
    if (raw.compareAtPriceMinor === null) out.compareAtPriceMinor = null;
    else if (!isInt(raw.compareAtPriceMinor) || raw.compareAtPriceMinor < 0 || raw.compareAtPriceMinor > MAX_MINOR) errors.push(`${label}: compareAtPriceMinor must be a whole number`);
    else out.compareAtPriceMinor = raw.compareAtPriceMinor;
  }
  if (raw.sku !== undefined) {
    if (raw.sku === null || raw.sku === '') out.sku = null;
    else if (typeof raw.sku !== 'string' || !SKU.test(raw.sku)) errors.push(`${label}: sku may use letters, numbers, dot, dash and underscore (max 64)`);
    else out.sku = raw.sku;
  }
  if (raw.weightGrams !== undefined) {
    if (raw.weightGrams === null) out.weightGrams = null;
    else if (!isInt(raw.weightGrams) || raw.weightGrams < 0 || raw.weightGrams > 1_000_000_000) errors.push(`${label}: weightGrams must be a whole number`);
    else out.weightGrams = raw.weightGrams;
  }
  if (raw.barcode !== undefined) out.barcode = text(raw.barcode, 64, `${label}: barcode`, errors);
  for (const k of ['trackInventory', 'allowBackorder'] as const) {
    if (raw[k] !== undefined) {
      if (typeof raw[k] !== 'boolean') errors.push(`${label}: ${k} must be true or false`);
      else out[k] = raw[k] as boolean;
    }
  }
  if (raw.initialStock !== undefined) {
    if (!isInt(raw.initialStock) || raw.initialStock < 0 || raw.initialStock > MAX_STOCK) errors.push(`${label}: initialStock must be a whole number from 0 to ${MAX_STOCK}`);
    else out.initialStock = raw.initialStock;
  }
  if (out.priceMinor !== undefined && typeof out.compareAtPriceMinor === 'number' && out.compareAtPriceMinor <= out.priceMinor) {
    errors.push(`${label}: compareAtPriceMinor must be higher than priceMinor`);
  }
  return out;
}

const withDefaults = (v: Partial<VariantInput>, optionValues: Record<string, string>): VariantInput => ({
  sku: v.sku ?? null,
  optionValues,
  priceMinor: v.priceMinor ?? 0,
  compareAtPriceMinor: v.compareAtPriceMinor ?? null,
  weightGrams: v.weightGrams ?? null,
  barcode: v.barcode ?? null,
  trackInventory: v.trackInventory ?? true,
  allowBackorder: v.allowBackorder ?? false,
  initialStock: v.initialStock ?? 0,
});

export function validateVariantCreate(raw: unknown, options: OptionDef[], label = 'variant'): Checked<VariantInput> {
  const errors: string[] = [];
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const optionValues = body.optionValues ?? {};
  if (!isValidCombination(optionValues, options)) errors.push(`${label}: optionValues must pick one allowed value for each option`);
  const fields = parseVariantFields(body, false, errors, label);
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: withDefaults(fields, optionValues as Record<string, string>) };
}

export function validateVariantPatch(raw: unknown): Checked<Partial<VariantInput>> {
  const errors: string[] = [];
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (body.optionValues !== undefined) errors.push('optionValues cannot be changed. Add a new variant instead');
  if (body.initialStock !== undefined) errors.push('use the inventory adjust endpoint to change stock');
  const fields = parseVariantFields(body, true, errors, 'variant');
  return errors.length ? { ok: false, errors } : { ok: true, value: fields };
}

export function validateProductCreate(raw: unknown): Checked<ProductInput> {
  const errors: string[] = [];
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const title = text(body.title, 255, 'title', errors, true) ?? '';
  const description = text(body.description, 5000, 'description', errors);
  const vendor = text(body.vendor, 120, 'vendor', errors);
  const status = body.status === undefined ? 'draft' : body.status;
  if (!PRODUCT_STATUSES.includes(status as ProductStatus)) errors.push(`status must be one of: ${PRODUCT_STATUSES.join(', ')}`);
  let handle: string | undefined;
  if (body.handle !== undefined) {
    if (typeof body.handle !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(body.handle) || body.handle.length > 80) errors.push('handle may use lowercase letters, numbers and dashes (max 80)');
    else handle = body.handle;
  }
  const opts = validateOptions(body.options);
  if (!opts.ok) errors.push(...opts.errors);
  const options = opts.ok ? opts.value : [];

  const variants: VariantInput[] = [];
  if (!Array.isArray(body.variants) || body.variants.length < 1) errors.push('at least one variant is required');
  else if (body.variants.length > MAX_VARIANTS) errors.push(`at most ${MAX_VARIANTS} variants`);
  else if (opts.ok) {
    const seen = new Set<string>();
    const skus = new Set<string>();
    body.variants.forEach((v: unknown, i: number) => {
      const r = validateVariantCreate(v, options, `variant ${i + 1}`);
      if (!r.ok) return void errors.push(...r.errors);
      const key = comboKey(r.value.optionValues, options);
      if (seen.has(key)) errors.push(`variant ${i + 1}: this option combination is used twice`);
      seen.add(key);
      if (r.value.sku) {
        if (skus.has(r.value.sku.toLowerCase())) errors.push(`variant ${i + 1}: duplicate sku`);
        skus.add(r.value.sku.toLowerCase());
      }
      variants.push(r.value);
    });
    if (!options.length && body.variants.length !== 1) errors.push('a product without options has exactly one variant');
  }
  const images = parseImages(body.images, errors);
  const tags = parseTags(body.tags, errors);
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { title, handle, description, status: status as ProductStatus, vendor, tags, options, variants, images } };
}

export type ProductPatch = Partial<Pick<ProductInput, 'title' | 'description' | 'status' | 'vendor' | 'tags' | 'images'>>;

export function validateProductPatch(raw: unknown): Checked<ProductPatch> {
  const errors: string[] = [];
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const patch: ProductPatch = {};
  if (body.title !== undefined) patch.title = text(body.title, 255, 'title', errors, true) ?? undefined;
  if (body.description !== undefined) patch.description = text(body.description, 5000, 'description', errors);
  if (body.vendor !== undefined) patch.vendor = text(body.vendor, 120, 'vendor', errors);
  if (body.status !== undefined) {
    if (!PRODUCT_STATUSES.includes(body.status as ProductStatus)) errors.push(`status must be one of: ${PRODUCT_STATUSES.join(', ')}`);
    else patch.status = body.status as ProductStatus;
  }
  if (body.tags !== undefined) patch.tags = parseTags(body.tags, errors);
  if (body.images !== undefined) patch.images = parseImages(body.images, errors);
  if (body.handle !== undefined || body.options !== undefined || body.variants !== undefined) {
    errors.push('handle, options and variants cannot be changed here');
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: patch };
}

export const defaultHandleFor = (title: string) => slugify(title);
