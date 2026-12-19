import { createElement, Fragment } from 'react';
import type { ReactElement } from 'react';
import { documentToCss } from '@storeway/builder-sdk';
import type { PageDocument } from '@storeway/builder-sdk';
import { renderNode } from './render';
import type { EditorOptions, H } from './types';

export interface PageRendererProps {
  document: PageDocument;
  data?: Record<string, unknown>;
  editor?: EditorOptions;
}

const h = createElement as unknown as H<ReactElement>;

/**
 * Renders a page document. Used by the storefront (server) and the builder canvas (client).
 * CSS is generated from whitelisted properties with unsafe values dropped, so the style tag is safe.
 */
export function PageRenderer({ document, data = {}, editor }: PageRendererProps) {
  const css = documentToCss(document);
  return createElement(
    Fragment,
    null,
    createElement('style', { dangerouslySetInnerHTML: { __html: css } }),
    renderNode(document.root, { data, editor }, h),
  );
}
