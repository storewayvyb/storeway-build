import { it } from 'vitest';
import assert from 'node:assert/strict';
import {
  ComponentRegistry, CORE_COMPONENTS, findNode, findParent, getPath, insertNode, moveNode, removeNode,
  updateProps, updateStyle, duplicateNode, createHistory, commit, undo, redo, validateDocument,
  documentToCss, isSafeCssValue, setHidden, BuilderError,
} from '../src/index';

it('builder core: nesting, drag/drop, history, css safety', () => {
let n = 0; const newId = () => 'id' + ++n;
const reg = new ComponentRegistry(CORE_COMPONENTS);
const mk = (t: string) => reg.create(t, newId);

let doc: any = { schemaVersion: 1, id: 'p1', root: mk('page') };
const sec = mk('section'); doc = insertNode(doc, reg, doc.root.id, 0, sec);
const cont = mk('container'); doc = insertNode(doc, reg, sec.id, 0, cont);
const row = mk('row'); doc = insertNode(doc, reg, cont.id, 0, row);
const btn = mk('button'); doc = insertNode(doc, reg, row.id, 0, btn);

// innermost child: the text inside the button is a real node and editable
const label = btn.children[0];
assert.equal(label.type, 'text');
doc = updateProps(doc, reg, label.id, { text: 'Buy now' });
assert.equal(findNode(doc.root, label.id)!.props.text, 'Buy now');
assert.deepEqual(getPath(doc.root, label.id)!.map((x: any) => x.type), ['page','section','container','row','button']);

// style per breakpoint
doc = updateStyle(doc, label.id, 'mobile', { fontSize: '14px' });
doc = updateStyle(doc, btn.id, 'base', { backgroundColor: '#ff0000' });
const css = documentToCss(doc);
assert.match(css, /background-color:#ff0000/);
assert.match(css, /@media \(max-width:640px\)\{.*font-size:14px/s);

// drag and drop: move whole button subtree to another container, any depth
const sec2 = mk('section'); doc = insertNode(doc, reg, doc.root.id, 1, sec2);
const stack = mk('stack'); doc = insertNode(doc, reg, sec2.id, 0, stack);
doc = moveNode(doc, reg, btn.id, stack.id, 0);
assert.equal(findParent(doc.root, btn.id)!.parent.id, stack.id);
assert.equal(findNode(doc.root, label.id)!.props.text, 'Buy now');

// cannot drop into own descendant, or invalid nesting
assert.throws(() => moveNode(doc, reg, sec.id, row.id, 0), BuilderError);
assert.throws(() => insertNode(doc, reg, label.id, 0, mk('text')), BuilderError); // text has no children
assert.throws(() => insertNode(doc, reg, btn.id, 0, mk('section')), BuilderError);

// reorder within same parent
const a = mk('text'), b = mk('text'), c = mk('text');
doc = insertNode(doc, reg, stack.id, 1, a); doc = insertNode(doc, reg, stack.id, 2, b); doc = insertNode(doc, reg, stack.id, 3, c);
doc = moveNode(doc, reg, a.id, stack.id, 4); // to the end
assert.deepEqual(findNode(doc.root, stack.id)!.children.map((x: any) => x.id), [btn.id, b.id, c.id, a.id]);

// duplicate gives all-new ids
const before = JSON.stringify(doc);
doc = duplicateNode(doc, reg, btn.id, newId);
const kids = findNode(doc.root, stack.id)!.children;
assert.equal(kids[1].type, 'button'); assert.notEqual(kids[1].id, btn.id); assert.notEqual(kids[1].children[0].id, label.id);
assert.equal(kids[1].children[0].props.text, 'Buy now');
assert.ok(before.length > 0);

// undo / redo
let h = createHistory(doc);
h = commit(h, updateProps(h.present, reg, label.id, { text: 'Changed' }));
assert.equal(findNode(h.present.root, label.id)!.props.text, 'Changed');
h = undo(h); assert.equal(findNode(h.present.root, label.id)!.props.text, 'Buy now');
h = redo(h); assert.equal(findNode(h.present.root, label.id)!.props.text, 'Changed');

// immutability: original untouched
assert.equal(findNode(doc.root, label.id)!.props.text, 'Buy now');

// remove, root protections, locking
doc = removeNode(doc, a.id);
assert.equal(findNode(doc.root, a.id), null);
assert.throws(() => removeNode(doc, doc.root.id), BuilderError);
doc = { ...doc, root: JSON.parse(JSON.stringify(doc.root)) };
findNode(doc.root, stack.id)!.locked = true;
assert.throws(() => updateProps(doc, reg, label.id, { text: 'x' }), BuilderError);
findNode(doc.root, stack.id)!.locked = false;

// validation
assert.deepEqual(validateDocument(doc, reg), []);
const bad: any = JSON.parse(JSON.stringify(doc)); findNode(bad.root, b.id)!.type = 'script';
assert.ok(validateDocument(bad, reg).some((e) => e.includes('Unregistered')));
const dup: any = JSON.parse(JSON.stringify(doc)); findNode(dup.root, b.id)!.id = c.id;
assert.ok(validateDocument(dup, reg).some((e) => e.includes('Duplicate')));
assert.throws(() => updateProps(doc, reg, b.id, { text: 42 }), BuilderError);

// CSS safety
assert.equal(isSafeCssValue('red; } body { display:none'), false);
assert.equal(isSafeCssValue('url(javascript:alert(1))'), false);
assert.equal(isSafeCssValue('url(https://cdn.x/a.png)'), true);
assert.equal(isSafeCssValue('clamp(1rem, 2vw, 3rem)'), true);
let evil = updateStyle(doc, b.id, 'base', { color: 'red;}body{display:none', behaviorX: 'y' } as any);
assert.ok(!documentToCss(evil).includes('display:none}'));
assert.ok(!documentToCss(evil).includes('behavior'));

// hidden per breakpoint
doc = setHidden(doc, b.id, 'mobile', true);
assert.match(documentToCss(doc), /@media \(max-width:640px\)\{.*display:none/s);

});
