export type Breakpoint = 'base' | 'tablet' | 'mobile';

/** Whitelisted style keys only. Anything else is rejected, never written to CSS. */
export const STYLE_KEYS = [
  'display', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignSelf',
  'gap', 'rowGap', 'columnGap', 'gridTemplateColumns', 'gridTemplateRows', 'gridColumn', 'gridRow',
  'flexGrow', 'flexShrink', 'flexBasis', 'order',
  'position', 'top', 'right', 'bottom', 'left', 'zIndex',
  'width', 'minWidth', 'maxWidth', 'height', 'minHeight', 'maxHeight', 'aspectRatio', 'overflow',
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
  'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'color', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition',
  'border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderRadius',
  'boxShadow', 'opacity', 'transform', 'transition',
  'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign',
  'textTransform', 'textDecoration', 'cursor',
] as const;

export type StyleKey = (typeof STYLE_KEYS)[number];
export type StyleProps = Partial<Record<StyleKey, string | number>>;
export type ResponsiveStyle = Partial<Record<Breakpoint, StyleProps>>;

export interface Binding {
  /** e.g. "product.title", "store.name", "collection.products" */
  source: string;
  fallback?: string;
}

export interface BuilderNode {
  id: string;
  type: string;
  name?: string;
  props: Record<string, unknown>;
  style: ResponsiveStyle;
  children: BuilderNode[];
  bindings?: Record<string, Binding>;
  hidden?: Partial<Record<Breakpoint, boolean>>;
  locked?: boolean;
}

export interface PageDocument {
  schemaVersion: 1;
  id: string;
  root: BuilderNode;
}

export interface ComponentDefinition {
  type: string;
  label: string;
  category: string;
  /** Can other nodes be dropped inside it? */
  canHaveChildren: boolean;
  /** Restrict child types. Omit to allow any registered type. */
  allowedChildren?: string[];
  /** Restrict where it may be placed. Omit to allow any parent that accepts children. */
  allowedParents?: string[];
  defaultProps: Record<string, unknown>;
  defaultStyle: ResponsiveStyle;
  /** Optional factory for compound components, e.g. Button containing a Text child. */
  createChildren?: (newId: () => string) => BuilderNode[];
  /** Return an error message, or null when props are valid. */
  validateProps?: (props: Record<string, unknown>) => string | null;
}

export type IdFactory = () => string;
