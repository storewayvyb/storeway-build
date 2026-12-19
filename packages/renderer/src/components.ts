import type { NodeRenderer } from './types';
import { asText, safeUrl } from './sanitize';

const CONTAINER_TAGS: Record<string, string> = {
  page: 'main', section: 'section', container: 'div', stack: 'div', row: 'div', grid: 'div',
  header: 'header', footer: 'footer',
};

const container: (tag: string) => NodeRenderer = (tag) => ({ h, common, kids }) => h(tag, common, ...kids);

interface ProductCard { handle?: string; title?: string; price?: string | number; image?: string }

export const RENDERERS: Record<string, NodeRenderer> = {
  ...Object.fromEntries(Object.entries(CONTAINER_TAGS).map(([t, tag]) => [t, container(tag)])),

  spacer: ({ h, common }) => h('div', { ...common, 'aria-hidden': 'true' }),
  divider: ({ h, common }) => h('div', { ...common, role: 'separator' }),

  heading: ({ h, common, props }) => {
    const level = Math.min(6, Math.max(1, Math.trunc(Number(props.level)) || 2));
    return h(`h${level}`, common, asText(props.text));
  },

  text: ({ h, common, props }) => {
    const tag = props.as === 'span' ? 'span' : 'p';
    return h(tag, common, asText(props.text));
  },

  image: ({ h, common, props }) => {
    const src = safeUrl(props.src);
    return h('img', { ...common, src: src ?? undefined, alt: asText(props.alt), loading: 'lazy' });
  },

  // The label is a child node, so kids carry the editable text.
  button: ({ h, common, props, kids }) =>
    h('a', { ...common, href: safeUrl(props.href) ?? '#' }, ...kids),

  icon: ({ h, common, props }) =>
    h('span', { ...common, 'aria-hidden': 'true', 'data-icon': asText(props.name) }),

  'product-grid': ({ h, common, props, ctx }) => {
    const collections = (ctx.data.collections ?? {}) as Record<string, { products?: ProductCard[] } | undefined>;
    const key = asText(props.collection);
    const own = Object.prototype.hasOwnProperty.call(collections, key);
    const products = (own ? collections[key]?.products : undefined) ?? [];
    const limit = Math.min(48, Math.max(1, Math.trunc(Number(props.limit)) || 8));
    const cards = products.slice(0, limit).map((p) => {
      const href = p.handle ? `/products/${encodeURIComponent(p.handle)}` : '#';
      const img = safeUrl(p.image);
      return h(
        'article',
        null,
        h('a', { href }, img ? h('img', { src: img, alt: asText(p.title), loading: 'lazy' }) : null,
          h('h3', null, asText(p.title)),
          h('p', null, asText(p.price))),
      );
    });
    return h('div', common, ...cards);
  },
};
