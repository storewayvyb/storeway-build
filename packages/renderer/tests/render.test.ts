import { it } from 'vitest';
import assert from 'node:assert/strict';
import {
  ComponentRegistry, CORE_COMPONENTS, insertNode, updateProps, setHidden,
} from '@storeway/builder-sdk';
import type { PageDocument } from '@storeway/builder-sdk';
import { renderNode } from '../src/render';
import { safeUrl } from '../src/sanitize';
import { resolveBinding } from '../src/bindings';

type El = { html: string };
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const h = (tag: string, props: Record<string, unknown> | null, ...kids: Array<El | string | null>): El => {
  const attrs = Object.entries(props ?? {})
    .filter(([, v]) => v !== undefined && v !== null && typeof v !== 'function')
    .map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  const inner = kids.map((k) => (k === null ? '' : typeof k === 'string' ? esc(k) : k.html)).join('');
  return { html: `<${tag}${attrs}>${inner}</${tag}>` };
};

it('renderer: nested render, escaping, bindings, hidden, editor, products', () => {
  let n = 0; const newId = () => 'r' + ++n;
  const reg = new ComponentRegistry(CORE_COMPONENTS);
  const mk = (t: string) => reg.create(t, newId);

  let doc: PageDocument = { schemaVersion: 1, id: 'p', root: mk('page') };
  const sec = mk('section'); doc = insertNode(doc, reg, doc.root.id, 0, sec);
  const btn = mk('button'); doc = insertNode(doc, reg, sec.id, 0, btn);
  const label = btn.children[0];
  const out = (d: PageDocument, ctx = {}) => renderNode(d.root, { data: {}, ...ctx }, h)!.html;

  // nested button text renders inside the link
  doc = updateProps(doc, reg, label.id, { text: 'Buy now' });
  let html = out(doc);
  assert.match(html, /<a className="n-r\d+" href="#"><span className="n-r\d+">Buy now<\/span><\/a>/);

  // XSS: text is escaped, javascript: links neutralised
  doc = updateProps(doc, reg, label.id, { text: '<script>alert(1)</script>' });
  doc = updateProps(doc, reg, btn.id, { href: 'javascript:alert(1)' });
  html = out(doc);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('javascript:'));
  assert.equal(safeUrl(' JaVa\nScRiPt:alert(1)'), null);
  assert.equal(safeUrl('//evil.com/x'), null);
  assert.equal(safeUrl('/collections/all'), '/collections/all');
  assert.equal(safeUrl('https://shop.example.com'), 'https://shop.example.com');

  // unknown component types are never rendered
  const evil: PageDocument = JSON.parse(JSON.stringify(doc));
  evil.root.children[0].children.push({ id: 'x', type: 'script', props: { text: 'boom' }, style: {}, children: [] });
  assert.ok(!out(evil).includes('boom'));

  // data bindings with fallback
  const hd = mk('heading'); doc = insertNode(doc, reg, sec.id, 0, hd);
  const bound: PageDocument = JSON.parse(JSON.stringify(doc));
  const hdNode = bound.root.children[0].children[0];
  hdNode.bindings = { text: { source: 'product.title', fallback: 'Untitled' } };
  assert.match(out(bound, { data: { product: { title: 'Ankara Dress' } } }), /<h2[^>]*>Ankara Dress<\/h2>/);
  assert.match(out(bound), /<h2[^>]*>Untitled<\/h2>/);
  assert.equal(resolveBinding('__proto__.polluted', {}), null);
  assert.equal(resolveBinding('a.b', { a: { b: { c: 1 } } }), null);

  // heading level is clamped
  hdNode.props.level = 9;
  assert.match(out(bound), /<h6/);

  // hidden on all devices: omitted publicly, shown in the editor
  const hid = setHidden(setHidden(setHidden(doc, btn.id, 'base', true), btn.id, 'tablet', true), btn.id, 'mobile', true);
  assert.ok(!out(hid).includes('href='));
  assert.ok(out(hid, { editor: { showHidden: true } }).includes('href='));

  // editor mode exposes node ids and selection
  const ed = out(doc, { editor: { selectedId: label.id, onSelect: () => {} } });
  assert.ok(ed.includes(`data-node-id="${label.id}"`));
  assert.ok(ed.includes('data-selected="true"'));
  assert.ok(!out(doc).includes('data-node-id'));
  // drag handles: every node except the root is draggable
  const dr = out(doc, { editor: { onDragStart: () => {} } });
  assert.ok(!dr.startsWith('<main className="n-r1" data-node-id="r1" data-node-type="page" draggable'));
  assert.ok(dr.includes(`data-node-id="${btn.id}" data-node-type="button" draggable="true"`));

  // product grid from store data, limited, with unsafe image dropped
  const pg = mk('product-grid'); pg.props = { collection: 'featured', limit: 2 };
  doc = insertNode(doc, reg, sec.id, 0, pg);
  html = out(doc, { data: { collections: { featured: { products: [
    { handle: 'a b', title: 'One', price: '₦5,000', image: 'https://cdn.x/1.png' },
    { handle: 'two', title: 'Two', price: 7000, image: 'javascript:x' },
    { handle: 'three', title: 'Three', price: 1 },
  ] } } } });
  assert.ok(html.includes('href="/products/a%20b"'));
  assert.ok(html.includes('Two') && !html.includes('Three'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(!out(doc, { data: { collections: JSON.parse('{"__proto__":{"products":[{"title":"Leak"}]}}') } }).includes('Leak'));
});
