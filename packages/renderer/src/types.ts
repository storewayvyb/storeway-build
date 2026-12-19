import type { BuilderNode } from '@storeway/builder-sdk';

/** createElement-compatible factory. Children are passed as varargs so React needs no keys. */
export type H<T> = (tag: string, props: Record<string, unknown> | null, ...children: Array<T | string | null>) => T;

export interface EditorOptions {
  selectedId?: string | null;
  /** Show nodes that are hidden on every device (the canvas needs to edit them). */
  showHidden?: boolean;
  onSelect?: (id: string) => void;
  /** Make nodes draggable (the root never is). Event is the browser DragEvent. */
  onDragStart?: (id: string, event: unknown) => void;
  onDragEnd?: (id: string, event: unknown) => void;
  /** Double click, used for inline text editing. */
  onDoubleClick?: (id: string, event: unknown) => void;
}

export interface RenderContext {
  /** Live store data for bindings, e.g. { product: { title }, store: { name }, collections: {...} } */
  data: Record<string, unknown>;
  editor?: EditorOptions;
}

export interface RenderArgs<T> {
  node: BuilderNode;
  props: Record<string, unknown>;
  common: Record<string, unknown>;
  kids: T[];
  h: H<T>;
  ctx: RenderContext;
}

export type NodeRenderer = <T>(args: RenderArgs<T>) => T;
