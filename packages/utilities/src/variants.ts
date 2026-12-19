export interface OptionDef { name: string; values: string[] }
export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 100;

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export function validateOptions(raw: unknown): Checked<OptionDef[]> {
  if (raw === undefined) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return { ok: false, errors: ['options must be a list'] };
  if (raw.length > MAX_OPTIONS) return { ok: false, errors: [`at most ${MAX_OPTIONS} options`] };
  const errors: string[] = [];
  const names = new Set<string>();
  const options: OptionDef[] = [];
  raw.forEach((o, i) => {
    const name = typeof o?.name === 'string' ? o.name.trim() : '';
    if (!name || name.length > 30) errors.push(`option ${i + 1}: name is required (max 30 characters)`);
    if (names.has(name.toLowerCase())) errors.push(`option ${i + 1}: duplicate name "${name}"`);
    names.add(name.toLowerCase());
    const values: string[] = [];
    const seen = new Set<string>();
    if (!Array.isArray(o?.values) || o.values.length < 1 || o.values.length > 50) {
      errors.push(`option "${name}": give 1 to 50 values`);
    } else {
      for (const v of o.values) {
        const value = typeof v === 'string' ? v.trim() : '';
        if (!value || value.length > 50) errors.push(`option "${name}": each value must be 1 to 50 characters`);
        else if (seen.has(value.toLowerCase())) errors.push(`option "${name}": duplicate value "${value}"`);
        else { seen.add(value.toLowerCase()); values.push(value); }
      }
    }
    options.push({ name, values });
  });
  if (!errors.length && countCombinations(options) > MAX_VARIANTS) {
    errors.push(`these options make more than ${MAX_VARIANTS} variants`);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: options };
}

export const countCombinations = (options: OptionDef[]) => options.reduce((n, o) => n * o.values.length, 1);

/** Size x Colour -> [{Size:S,Colour:Red}, {Size:S,Colour:Blue}, ...]. No options -> one empty combination. */
export function generateCombinations(options: OptionDef[]): Record<string, string>[] {
  let out: Record<string, string>[] = [{}];
  for (const o of options) {
    out = out.flatMap((combo) => o.values.map((v) => ({ ...combo, [o.name]: v })));
  }
  return out;
}

/** Stable identity of a combination, in option order. */
export const comboKey = (values: Record<string, string>, options: OptionDef[]) =>
  JSON.stringify(options.map((o) => values[o.name] ?? null));

export const variantTitle = (values: Record<string, string>, options: OptionDef[]) =>
  options.length ? options.map((o) => values[o.name]).join(' / ') : 'Default';

/** True when `values` names every option once, using only allowed values. */
export function isValidCombination(values: unknown, options: OptionDef[]): values is Record<string, string> {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return false;
  const v = values as Record<string, unknown>;
  if (Object.keys(v).length !== options.length) return false;
  return options.every((o) => typeof v[o.name] === 'string' && o.values.includes(v[o.name] as string));
}
