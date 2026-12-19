/** Only http(s), mailto, tel, site-relative paths and #anchors. Anything else becomes null. */
export function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const v = value.replace(/[\u0000-\u001f\u007f\s]+/g, '').trim();
  if (!v) return null;
  if (v.startsWith('//')) return null;
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(v)) return value.trim();
  return null;
}

export function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
}
