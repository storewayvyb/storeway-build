import type { BuilderNode, PageDocument } from '@storeway/builder-sdk';
import { walk } from '@storeway/builder-sdk';

export const MAX_GRID_COLLECTIONS = 10;
export const MAX_GRID_ITEMS = 48;

/**
 * Which collections does this page need? One entry per distinct handle, with the largest
 * "limit" asked for. Capped, so a hostile document cannot trigger a flood of queries.
 */
export function collectGridCollections(doc: PageDocument): Map<string, number> {
  const out = new Map<string, number>();
  walk(doc.root, (n: BuilderNode) => {
    if (n.type !== 'product-grid') return;
    const handle = typeof n.props.collection === 'string' && n.props.collection ? n.props.collection : 'all';
    const limit = Math.min(MAX_GRID_ITEMS, Math.max(1, Math.trunc(Number(n.props.limit)) || 8));
    if (!out.has(handle) && out.size >= MAX_GRID_COLLECTIONS) return;
    out.set(handle, Math.max(out.get(handle) ?? 0, limit));
  });
  return out;
}
