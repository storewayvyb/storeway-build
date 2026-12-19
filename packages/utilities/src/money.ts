/** Money is always stored as whole minor units (kobo, cents). Never as floating point. */
export const MAX_MINOR = 2_000_000_000;

/** "1500", "1500.5" or "1500.50" -> 150050. Returns null for anything else (commas, signs, exponents, 3 decimals). */
export function parseMajorToMinor(input: string | number): number | null {
  let text: string;
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) return null;
    if (Math.abs(input * 100 - Math.round(input * 100)) > 1e-6) return null; // more than 2 decimals
    text = (Math.round(input * 100) / 100).toFixed(2);
  } else {
    text = input.trim();
  }
  const m = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text);
  if (!m) return null;
  const minor = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0');
  return minor <= MAX_MINOR ? minor : null;
}

export function formatMinor(minor: number, currency = 'NGN', locale = 'en-NG'): string {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

/** 150050 -> "1500.50", 150000 -> "1500". For filling in price fields. */
export function minorToMajor(minor: number): string {
  const whole = Math.trunc(minor / 100);
  const cents = Math.abs(minor % 100);
  return cents ? `${whole}.${String(cents).padStart(2, '0')}` : String(whole);
}
