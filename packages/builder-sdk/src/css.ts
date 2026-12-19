import { STYLE_KEYS } from './types';
import type { Breakpoint, PageDocument, BuilderNode, StyleProps } from './types';
import { walk } from './tree';

const ALLOWED = new Set<string>(STYLE_KEYS);

/** Blocks CSS injection: no breaking out of the declaration, no scripts, no remote imports. */
export function isSafeCssValue(value: string | number): boolean {
  const v = String(value);
  if (v.length > 500) return false;
  if (/[;{}<>\\]/.test(v)) return false;
  if (/expression\s*\(|javascript:|@import|behavior\s*:/i.test(v)) return false;
  if (/url\s*\(/i.test(v) && !/url\(\s*["']?(https:\/\/|\/)/i.test(v)) return false;
  return true;
}

const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const cls = (id: string) => 'n-' + id.replace(/[^a-zA-Z0-9_-]/g, '');

function declarations(style: StyleProps | undefined): string {
  if (!style) return '';
  return Object.entries(style)
    .filter(([k, v]) => ALLOWED.has(k) && v !== undefined && isSafeCssValue(v))
    .map(([k, v]) => `${kebab(k)}:${v}`)
    .join(';');
}

const MEDIA: Record<Exclude<Breakpoint, 'base'>, string> = {
  tablet: '@media (max-width:1024px)',
  mobile: '@media (max-width:640px)',
};

export function nodeClass(node: BuilderNode): string {
  return cls(node.id);
}

/** Per-node CSS with tablet and mobile overrides. Each node renders with class nodeClass(node). */
export function documentToCss(doc: PageDocument): string {
  const base: string[] = [];
  const tablet: string[] = [];
  const mobile: string[] = [];
  walk(doc.root, (n) => {
    const sel = '.' + cls(n.id);
    const b = declarations(n.style.base);
    const t = declarations(n.style.tablet);
    const m = declarations(n.style.mobile);
    if (b) base.push(`${sel}{${b}}`);
    if (t) tablet.push(`${sel}{${t}}`);
    if (m) mobile.push(`${sel}{${m}}`);
    if (n.hidden?.base) base.push(`${sel}{display:none}`);
    if (n.hidden?.tablet) tablet.push(`${sel}{display:none}`);
    if (n.hidden?.mobile) mobile.push(`${sel}{display:none}`);
  });
  const out = [...base];
  if (tablet.length) out.push(`${MEDIA.tablet}{${tablet.join('')}}`);
  if (mobile.length) out.push(`${MEDIA.mobile}{${mobile.join('')}}`);
  return out.join('\n');
}
