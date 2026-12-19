import {
  MAX_VARIANTS, comboKey, generateCombinations, minorToMajor, parseMajorToMinor, validateOptions, variantTitle,
} from '@storeway/utilities';
import type { OptionDef } from '@storeway/utilities';

export interface OptionRow { name: string; valuesText: string }

export interface VariantRow {
  key: string;
  optionValues: Record<string, string>;
  title: string;
  price: string;
  compareAt: string;
  sku: string;
  stock: string;
  trackInventory: boolean;
}

export interface ProductForm {
  title: string;
  description: string;
  vendor: string;
  status: 'draft' | 'active';
  tagsText: string;
  images: { url: string; alt: string }[];
  options: OptionRow[];
  variants: VariantRow[];
}

const blankVariant = (): VariantRow => ({
  key: '[]', optionValues: {}, title: 'Default', price: '', compareAt: '', sku: '', stock: '', trackInventory: true,
});

export const emptyForm = (): ProductForm => ({
  title: '', description: '', vendor: '', status: 'draft', tagsText: '', images: [], options: [], variants: [blankVariant()],
});

/** "Red, blue ,Red" -> ["Red", "blue"]. Names and values are trimmed; duplicates (any case) dropped. */
export function parseOptionRows(rows: OptionRow[]): OptionDef[] {
  return rows
    .map((r) => {
      const seen = new Set<string>();
      const values: string[] = [];
      for (const raw of r.valuesText.split(',')) {
        const v = raw.trim();
        if (v && !seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); values.push(v); }
      }
      return { name: r.name.trim(), values };
    })
    .filter((o) => o.name || o.values.length);
}

/**
 * Rebuilds the variant rows after the options changed. Rows for combinations that still exist keep
 * what was typed; new combinations start with the first row's price. If the options are not valid yet
 * (e.g. a name is still empty) nothing changes.
 */
export function syncVariants(form: ProductForm): VariantRow[] {
  const options = parseOptionRows(form.options);
  const checked = validateOptions(options);
  if (!checked.ok) return form.variants;
  const existing = new Map(form.variants.map((v) => [v.key, v]));
  const first = form.variants[0];
  return generateCombinations(checked.value).map((combo) => {
    const key = comboKey(combo, checked.value);
    return (
      existing.get(key) ?? {
        key, optionValues: combo, title: variantTitle(combo, checked.value),
        price: first?.price ?? '', compareAt: '', sku: '', stock: '', trackInventory: first?.trackInventory ?? true,
      }
    );
  }).map((row) => ({ ...row, title: variantTitle(row.optionValues, checked.value) }));
}

export type Built<T> = { ok: true; payload: T } | { ok: false; errors: string[] };

function parseStock(text: string): number | null {
  const t = text.trim();
  if (!t) return 0;
  return /^\d{1,7}$/.test(t) ? Number(t) : null;
}

/** Variant fields typed as text -> the API's numbers. Used by create and by row edits. */
export function variantFields(
  row: { price: string; compareAt: string; sku: string; trackInventory: boolean },
  label: string,
): Built<{ priceMinor: number; compareAtPriceMinor: number | null; sku: string | null; trackInventory: boolean }> {
  const errors: string[] = [];
  const priceMinor = parseMajorToMinor(row.price);
  if (priceMinor === null) errors.push(`${label}: enter a price like 1500 or 1500.50`);
  let compareAtPriceMinor: number | null = null;
  if (row.compareAt.trim()) {
    compareAtPriceMinor = parseMajorToMinor(row.compareAt);
    if (compareAtPriceMinor === null) errors.push(`${label}: compare-at price is not a valid amount`);
    else if (priceMinor !== null && compareAtPriceMinor <= priceMinor) errors.push(`${label}: compare-at price must be higher than the price`);
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, payload: { priceMinor: priceMinor!, compareAtPriceMinor, sku: row.sku.trim() || null, trackInventory: row.trackInventory } };
}

export function toCreatePayload(form: ProductForm): Built<Record<string, unknown>> {
  const errors: string[] = [];
  if (!form.title.trim()) errors.push('Enter a product title');
  const options = parseOptionRows(form.options);
  const checked = validateOptions(options);
  if (!checked.ok) errors.push(...checked.errors);
  if (form.variants.length > MAX_VARIANTS) errors.push(`At most ${MAX_VARIANTS} variants`);

  const variants = form.variants.map((v) => {
    const label = `Variant "${v.title}"`;
    const f = variantFields(v, label);
    const stock = parseStock(v.stock);
    if (stock === null) errors.push(`${label}: stock must be a whole number`);
    if (!f.ok) { errors.push(...f.errors); return null; }
    return {
      optionValues: v.optionValues, priceMinor: f.payload.priceMinor,
      ...(f.payload.compareAtPriceMinor !== null ? { compareAtPriceMinor: f.payload.compareAtPriceMinor } : {}),
      ...(f.payload.sku ? { sku: f.payload.sku } : {}),
      trackInventory: f.payload.trackInventory, initialStock: stock ?? 0,
    };
  });
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    payload: {
      title: form.title.trim(),
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...(form.vendor.trim() ? { vendor: form.vendor.trim() } : {}),
      status: form.status,
      tags: splitTags(form.tagsText),
      options: checked.ok ? checked.value : [],
      variants,
      images: form.images.filter((i) => i.url.trim()).map((i) => ({ url: i.url.trim(), alt: i.alt.trim() })),
    },
  };
}

export const splitTags = (text: string) => text.split(',').map((t) => t.trim()).filter(Boolean);

/** The editable product-level fields -> a PATCH body. Variants are saved one by one. */
export function toPatchPayload(f: Pick<ProductForm, 'title' | 'description' | 'vendor' | 'tagsText' | 'images'> & { status: string }): Built<Record<string, unknown>> {
  if (!f.title.trim()) return { ok: false, errors: ['Enter a product title'] };
  return {
    ok: true,
    payload: {
      title: f.title.trim(),
      description: f.description.trim() || null,
      vendor: f.vendor.trim() || null,
      status: f.status,
      tags: splitTags(f.tagsText),
      images: f.images.filter((i) => i.url.trim()).map((i) => ({ url: i.url.trim(), alt: i.alt.trim() })),
    },
  };
}

export { minorToMajor };
