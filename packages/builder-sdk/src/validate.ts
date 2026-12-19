import type { PageDocument } from './types';
import type { ComponentRegistry } from './registry';
import { walk } from './tree';

export const LIMITS = { maxDepth: 32, maxNodes: 5000 };

/** Run before every save and publish. Returns a list of problems; empty means valid. */
export function validateDocument(doc: PageDocument, registry: ComponentRegistry): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  let count = 0;

  if (doc.schemaVersion !== 1) errors.push(`Unsupported schemaVersion: ${doc.schemaVersion}`);

  const check = (parent: PageDocument['root'] | null, node: PageDocument['root'], depth: number) => {
    count++;
    if (ids.has(node.id)) errors.push(`Duplicate id: ${node.id}`);
    ids.add(node.id);
    if (depth > LIMITS.maxDepth) errors.push(`Too deep at ${node.id}`);
    const def = registry.get(node.type);
    if (!def) {
      errors.push(`Unregistered component type: ${node.type}`);
    } else {
      const err = def.validateProps?.(node.props);
      if (err) errors.push(`${node.id}: ${err}`);
      if (parent && !registry.canNest(parent.type, node.type)) {
        errors.push(`${node.type} is not allowed inside ${parent.type} (${node.id})`);
      }
    }
    node.children.forEach((c) => check(node, c, depth + 1));
  };
  check(null, doc.root, 0);

  if (count > LIMITS.maxNodes) errors.push(`Too many nodes: ${count}`);
  void walk;
  return errors;
}
