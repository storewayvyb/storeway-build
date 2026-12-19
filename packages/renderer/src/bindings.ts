import type { BuilderNode } from '@storeway/builder-sdk';

const BLOCKED = new Set(['__proto__', 'prototype', 'constructor']);

/** Looks up "product.title" in store data. Returns text for strings and numbers only. */
export function resolveBinding(source: string, data: Record<string, unknown>): string | null {
  let cur: unknown = data;
  for (const part of source.split('.')) {
    if (BLOCKED.has(part) || cur === null || typeof cur !== 'object') return null;
    if (!Object.prototype.hasOwnProperty.call(cur, part)) return null;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' || typeof cur === 'number' ? String(cur) : null;
}

/** Node props with data bindings applied on top (fallback when the data is missing). */
export function resolveProps(node: BuilderNode, data: Record<string, unknown>): Record<string, unknown> {
  const props: Record<string, unknown> = { ...node.props };
  for (const [key, binding] of Object.entries(node.bindings ?? {})) {
    const value = resolveBinding(binding.source, data);
    if (value !== null) props[key] = value;
    else if (binding.fallback !== undefined) props[key] = binding.fallback;
  }
  return props;
}
