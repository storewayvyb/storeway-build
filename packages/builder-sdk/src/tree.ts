import type { Breakpoint, BuilderNode, IdFactory, PageDocument, StyleProps } from './types';
import type { ComponentRegistry } from './registry';

export class BuilderError extends Error {}

const defaultId: IdFactory = () => globalThis.crypto.randomUUID();

export function findNode(node: BuilderNode, id: string): BuilderNode | null {
  if (node.id === id) return node;
  for (const c of node.children) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return null;
}

/** Returns the parent node and the index of `id` inside it. */
export function findParent(
  node: BuilderNode,
  id: string,
): { parent: BuilderNode; index: number } | null {
  for (let i = 0; i < node.children.length; i++) {
    if (node.children[i].id === id) return { parent: node, index: i };
    const hit = findParent(node.children[i], id);
    if (hit) return hit;
  }
  return null;
}

/** Ancestors from root down to (and excluding) the node. Used for the breadcrumb / layers panel. */
export function getPath(node: BuilderNode, id: string): BuilderNode[] | null {
  if (node.id === id) return [];
  for (const c of node.children) {
    const sub = getPath(c, id);
    if (sub) return [node, ...sub];
  }
  return null;
}

export function walk(node: BuilderNode, visit: (n: BuilderNode, depth: number) => void, depth = 0) {
  visit(node, depth);
  node.children.forEach((c) => walk(c, visit, depth + 1));
}

function mapNode(
  node: BuilderNode,
  id: string,
  fn: (n: BuilderNode) => BuilderNode,
): BuilderNode {
  if (node.id === id) return fn(node);
  let changed = false;
  const children = node.children.map((c) => {
    const next = mapNode(c, id, fn);
    if (next !== c) changed = true;
    return next;
  });
  return changed ? { ...node, children } : node;
}

function requireNode(doc: PageDocument, id: string): BuilderNode {
  const n = findNode(doc.root, id);
  if (!n) throw new BuilderError(`Node not found: ${id}`);
  return n;
}

function assertEditable(doc: PageDocument, id: string) {
  const path = getPath(doc.root, id) ?? [];
  if ([...path, requireNode(doc, id)].some((n) => n.locked)) {
    throw new BuilderError(`Node is locked: ${id}`);
  }
}

export function insertNode(
  doc: PageDocument,
  registry: ComponentRegistry,
  parentId: string,
  index: number,
  node: BuilderNode,
): PageDocument {
  const parent = requireNode(doc, parentId);
  assertEditable(doc, parentId);
  if (!registry.canNest(parent.type, node.type)) {
    throw new BuilderError(`${node.type} cannot be placed inside ${parent.type}`);
  }
  const at = Math.max(0, Math.min(index, parent.children.length));
  const root = mapNode(doc.root, parentId, (p) => ({
    ...p,
    children: [...p.children.slice(0, at), node, ...p.children.slice(at)],
  }));
  return { ...doc, root };
}

export function removeNode(doc: PageDocument, id: string): PageDocument {
  if (id === doc.root.id) throw new BuilderError('The root cannot be removed');
  assertEditable(doc, id);
  const loc = findParent(doc.root, id);
  if (!loc) throw new BuilderError(`Node not found: ${id}`);
  const root = mapNode(doc.root, loc.parent.id, (p) => ({
    ...p,
    children: p.children.filter((c) => c.id !== id),
  }));
  return { ...doc, root };
}

/** Drag-and-drop: move a node (with all its descendants) anywhere valid. */
export function moveNode(
  doc: PageDocument,
  registry: ComponentRegistry,
  id: string,
  newParentId: string,
  index: number,
): PageDocument {
  if (id === doc.root.id) throw new BuilderError('The root cannot be moved');
  const node = requireNode(doc, id);
  assertEditable(doc, id);
  if (id === newParentId || findNode(node, newParentId)) {
    throw new BuilderError('Cannot move a node into itself or its own descendant');
  }
  const newParent = requireNode(doc, newParentId);
  assertEditable(doc, newParentId);
  if (!registry.canNest(newParent.type, node.type)) {
    throw new BuilderError(`${node.type} cannot be placed inside ${newParent.type}`);
  }
  const from = findParent(doc.root, id)!;
  // Removing first shifts later siblings left when staying in the same parent.
  const adjusted = from.parent.id === newParentId && from.index < index ? index - 1 : index;
  const without = removeNode(doc, id);
  return insertNode(without, registry, newParentId, adjusted, node);
}

export function updateProps(
  doc: PageDocument,
  registry: ComponentRegistry,
  id: string,
  patch: Record<string, unknown>,
): PageDocument {
  const node = requireNode(doc, id);
  assertEditable(doc, id);
  const props = { ...node.props, ...patch };
  const err = registry.get(node.type)?.validateProps?.(props);
  if (err) throw new BuilderError(err);
  return { ...doc, root: mapNode(doc.root, id, (n) => ({ ...n, props })) };
}

/** Edit the style of one node for one breakpoint. A null value clears the property. */
export function updateStyle(
  doc: PageDocument,
  id: string,
  breakpoint: Breakpoint,
  patch: Record<string, string | number | null>,
): PageDocument {
  requireNode(doc, id);
  assertEditable(doc, id);
  return {
    ...doc,
    root: mapNode(doc.root, id, (n) => {
      const current: StyleProps = { ...(n.style[breakpoint] ?? {}) };
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) delete (current as Record<string, unknown>)[k];
        else (current as Record<string, unknown>)[k] = v;
      }
      return { ...n, style: { ...n.style, [breakpoint]: current } };
    }),
  };
}

export function renameNode(doc: PageDocument, id: string, name: string): PageDocument {
  requireNode(doc, id);
  return { ...doc, root: mapNode(doc.root, id, (n) => ({ ...n, name })) };
}

export function setHidden(
  doc: PageDocument,
  id: string,
  breakpoint: Breakpoint,
  hidden: boolean,
): PageDocument {
  requireNode(doc, id);
  return {
    ...doc,
    root: mapNode(doc.root, id, (n) => ({ ...n, hidden: { ...n.hidden, [breakpoint]: hidden } })),
  };
}

export function cloneWithNewIds(node: BuilderNode, newId: IdFactory): BuilderNode {
  const copy = structuredClone(node);
  const reid = (n: BuilderNode) => {
    n.id = newId();
    n.children.forEach(reid);
  };
  reid(copy);
  return copy;
}

/** Duplicate a node and its whole subtree, right after the original. */
export function duplicateNode(
  doc: PageDocument,
  registry: ComponentRegistry,
  id: string,
  newId: IdFactory = defaultId,
): PageDocument {
  if (id === doc.root.id) throw new BuilderError('The root cannot be duplicated');
  const loc = findParent(doc.root, id)!;
  if (!loc) throw new BuilderError(`Node not found: ${id}`);
  const copy = cloneWithNewIds(loc.parent.children[loc.index], newId);
  return insertNode(doc, registry, loc.parent.id, loc.index + 1, copy);
}
