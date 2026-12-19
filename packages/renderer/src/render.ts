import type { BuilderNode } from '@storeway/builder-sdk';
import { nodeClass } from '@storeway/builder-sdk';
import type { H, RenderContext } from './types';
import { RENDERERS } from './components';
import { resolveProps } from './bindings';

const isHiddenEverywhere = (n: BuilderNode) =>
  !!(n.hidden?.base && n.hidden?.tablet && n.hidden?.mobile);

/**
 * Turns a document node (and everything nested inside it) into elements.
 * Unknown component types render nothing, so a document can never inject arbitrary tags.
 */
export function renderNode<T>(node: BuilderNode, ctx: RenderContext, h: H<T>, isRoot = true): T | null {
  const renderer = RENDERERS[node.type];
  if (!renderer) return null;
  if (isHiddenEverywhere(node) && !ctx.editor?.showHidden) return null;

  const kids: T[] = [];
  for (const child of node.children) {
    const el = renderNode(child, ctx, h, false);
    if (el !== null) kids.push(el);
  }

  const common: Record<string, unknown> = { className: nodeClass(node) };
  if (ctx.editor) {
    common['data-node-id'] = node.id;
    common['data-node-type'] = node.type;
    if (ctx.editor.selectedId === node.id) common['data-selected'] = 'true';
    const { onSelect, onDragStart, onDragEnd, onDoubleClick } = ctx.editor;
    if (onDragStart && !isRoot && !node.locked) {
      common.draggable = 'true';
      common.onDragStart = (e: { stopPropagation?: () => void }) => {
        e?.stopPropagation?.();
        onDragStart(node.id, e);
      };
      if (onDragEnd) common.onDragEnd = (e: unknown) => onDragEnd(node.id, e);
    }
    if (onDoubleClick) {
      common.onDoubleClick = (e: { stopPropagation?: () => void }) => {
        e?.stopPropagation?.();
        onDoubleClick(node.id, e);
      };
    }
    if (onSelect) {
      common.onClick = (e: { stopPropagation?: () => void; preventDefault?: () => void }) => {
        e?.stopPropagation?.();
        e?.preventDefault?.();
        onSelect(node.id);
      };
    }
  }

  return renderer({ node, props: resolveProps(node, ctx.data), common, kids, h, ctx });
}
