import type { BuilderNode, ComponentRegistry, PageDocument } from '@storeway/builder-sdk';
import { findNode, findParent } from '@storeway/builder-sdk';
import type { EditorAction } from './editor-state';

export type DropZone = 'before' | 'inside' | 'after';
export type Axis = 'x' | 'y';
export interface DropTarget { parentId: string; index: number; zone: DropZone; targetId: string }

/** What is being dragged: a brand new component from the library, or an existing node. */
export type DragPayload = { kind: 'new'; type: string } | { kind: 'move'; id: string };

/** Children of a row or a grid flow sideways; everything else flows down. */
export function axisOf(parent: BuilderNode | undefined): Axis {
  const s = parent?.style.base;
  if (!s) return 'y';
  if (s.display === 'grid') return 'x';
  const dir = String(s.flexDirection ?? 'row');
  return s.display === 'flex' && dir.startsWith('row') ? 'x' : 'y';
}

/**
 * Where is the pointer inside the hovered node? Middle of a container means "drop inside it",
 * the outer quarters mean "before" / "after" it.
 */
export function zoneFromPoint(
  rect: { left: number; top: number; width: number; height: number },
  point: { x: number; y: number },
  axis: Axis,
  canContain: boolean,
): DropZone {
  const ratio = axis === 'x' ? (point.x - rect.left) / (rect.width || 1) : (point.y - rect.top) / (rect.height || 1);
  if (canContain && ratio > 0.25 && ratio < 0.75) return 'inside';
  return ratio < 0.5 ? 'before' : 'after';
}

/**
 * Turns "pointer is over node X in zone Z" into a concrete (parent, index) slot.
 * If the slot is not allowed (nesting rules, or dropping a node into itself), it walks up to
 * the next ancestor that can take it. Returns null when nothing valid exists.
 */
export function resolveDrop(
  doc: PageDocument,
  registry: ComponentRegistry,
  drag: DragPayload,
  targetId: string,
  zone: DropZone,
): DropTarget | null {
  const dragType = drag.kind === 'new' ? drag.type : findNode(doc.root, drag.id)?.type;
  if (!dragType) return null;
  const dragged = drag.kind === 'move' ? findNode(doc.root, drag.id) : null;
  if (drag.kind === 'move' && drag.id === doc.root.id) return null;

  let target = findNode(doc.root, targetId);
  let z = zone;
  const originalTarget = targetId;
  while (target) {
    // never drop a node into itself or one of its own descendants
    const insideDragged = dragged && (target.id === dragged.id || findNode(dragged, target.id));
    if (!insideDragged) {
      if (z === 'inside' && registry.canNest(target.type, dragType)) {
        return { parentId: target.id, index: target.children.length, zone: 'inside', targetId: originalTarget };
      }
      if (z !== 'inside') {
        const loc = findParent(doc.root, target.id);
        if (loc && registry.canNest(loc.parent.type, dragType)) {
          return {
            parentId: loc.parent.id,
            index: z === 'before' ? loc.index : loc.index + 1,
            zone: z,
            targetId: originalTarget,
          };
        }
      }
    }
    // not allowed here: try the parent, appending inside it
    const up = findParent(doc.root, target.id);
    if (!up) return null;
    target = up.parent;
    z = 'inside';
  }
  return null;
}

/** Component type being dragged (needed to decide if a hovered node can contain it). */
export function dragTypeOf(doc: PageDocument, drag: DragPayload): string | undefined {
  return drag.kind === 'new' ? drag.type : findNode(doc.root, drag.id)?.type;
}

/** The editor action that performs a resolved drop. */
export function dropToAction(payload: DragPayload, t: DropTarget): EditorAction {
  return payload.kind === 'new'
    ? { type: 'insert', nodeType: payload.type, parentId: t.parentId, index: t.index }
    : { type: 'move', id: payload.id, parentId: t.parentId, index: t.index };
}
