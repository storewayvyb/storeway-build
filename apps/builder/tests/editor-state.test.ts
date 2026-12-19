import { it } from 'vitest';
import assert from 'node:assert/strict';
import { ComponentRegistry, CORE_COMPONENTS, findNode, findParent } from '@storeway/builder-sdk';
import type { PageDocument } from '@storeway/builder-sdk';
import {
  axisOf, dragTypeOf, dropToAction, createEditorReducer, createEditorState, resolveDrop, shortcutToAction, zoneFromPoint,
} from '../src/engine/editor';
import type { EditorAction, EditorState } from '../src/engine/editor';

it('editor: drop targets, reducer, clipboard, shortcuts', () => {
  let n = 0; const newId = () => 'e' + ++n;
  const reg = new ComponentRegistry(CORE_COMPONENTS);
  const reducer = createEditorReducer(reg, newId);
  const page: PageDocument = { schemaVersion: 1, id: 'p', root: reg.create('page', newId) };
  let s: EditorState = createEditorState(page);
  const run = (a: EditorAction) => { s = reducer(s, a); return s; };
  const doc = () => s.history.present;

  // build page > section > container > row
  run({ type: 'insert', nodeType: 'section', parentId: doc().root.id, index: 0 });
  const sec = s.selectedId!;
  run({ type: 'insert', nodeType: 'container', parentId: sec, index: 0 });
  const cont = s.selectedId!;
  run({ type: 'insert', nodeType: 'row', parentId: cont, index: 0 });
  const row = s.selectedId!;
  run({ type: 'insert', nodeType: 'button', parentId: row, index: 0 });
  const btn = s.selectedId!;
  assert.equal(findNode(doc().root, btn)!.children[0].props.text, 'Shop now');
  assert.equal(s.revision, 4);

  // drop resolution
  const into = resolveDrop(doc(), reg, { kind: 'new', type: 'text' }, cont, 'inside')!;
  assert.deepEqual([into.parentId, into.index], [cont, 1]);
  const after = resolveDrop(doc(), reg, { kind: 'new', type: 'text' }, btn, 'after')!;
  assert.deepEqual([after.parentId, after.index], [row, 1]);
  const before = resolveDrop(doc(), reg, { kind: 'new', type: 'text' }, btn, 'before')!;
  assert.deepEqual([before.parentId, before.index], [row, 0]);
  // a section can only live in the page, so it snaps up to the page
  const sect = resolveDrop(doc(), reg, { kind: 'new', type: 'section' }, cont, 'inside')!;
  assert.equal(sect.parentId, doc().root.id);
  // never into itself / own descendants
  const self = resolveDrop(doc(), reg, { kind: 'move', id: sec }, row, 'inside')!;
  assert.equal(self.parentId, doc().root.id);
  assert.equal(resolveDrop(doc(), reg, { kind: 'move', id: doc().root.id }, row, 'inside'), null);
  // text cannot hold children: dropping "inside" a text snaps to its parent
  const label = findNode(doc().root, btn)!.children[0].id;
  const nested = resolveDrop(doc(), reg, { kind: 'new', type: 'icon' }, label, 'inside')!;
  assert.equal(nested.parentId, btn);

  assert.equal(dragTypeOf(doc(), { kind: 'move', id: btn }), 'button');
  assert.equal(dragTypeOf(doc(), { kind: 'new', type: 'text' }), 'text');
  assert.deepEqual(dropToAction({ kind: 'new', type: 'text' }, after), { type: 'insert', nodeType: 'text', parentId: row, index: 1 });
  assert.deepEqual(dropToAction({ kind: 'move', id: btn }, before), { type: 'move', id: btn, parentId: row, index: 0 });

  // geometry
  const rect = { left: 0, top: 0, width: 100, height: 100 };
  assert.equal(zoneFromPoint(rect, { x: 50, y: 50 }, 'y', true), 'inside');
  assert.equal(zoneFromPoint(rect, { x: 50, y: 10 }, 'y', true), 'before');
  assert.equal(zoneFromPoint(rect, { x: 50, y: 90 }, 'y', true), 'after');
  assert.equal(zoneFromPoint(rect, { x: 50, y: 50 }, 'y', false), 'after');
  assert.equal(zoneFromPoint(rect, { x: 10, y: 50 }, 'x', true), 'before');
  assert.equal(axisOf(findNode(doc().root, row)!), 'x');
  assert.equal(axisOf(findNode(doc().root, cont)!), 'y');

  // drag and drop move through the reducer, whole subtree comes along
  run({ type: 'insert', nodeType: 'stack', parentId: cont, index: 1 });
  const stack = s.selectedId!;
  const slot = resolveDrop(doc(), reg, { kind: 'move', id: btn }, stack, 'inside')!;
  run({ type: 'move', id: btn, parentId: slot.parentId, index: slot.index });
  assert.equal(findParent(doc().root, btn)!.parent.id, stack);
  assert.equal(findNode(doc().root, btn)!.children.length, 1);

  // invalid action sets an error and leaves the document alone
  const before1 = doc();
  run({ type: 'insert', nodeType: 'section', parentId: btn, index: 0 });
  assert.ok(s.error);
  assert.equal(doc(), before1);
  run({ type: 'clearError' }); assert.equal(s.error, null);

  // edit the text inside the button, per device
  run({ type: 'updateProps', id: label, patch: { text: 'Buy now' } });
  run({ type: 'setDevice', device: 'mobile' });
  run({ type: 'updateStyle', id: label, patch: { fontSize: '12px' } });
  assert.equal(findNode(doc().root, label)!.style.mobile!.fontSize, '12px');
  assert.equal(findNode(doc().root, label)!.style.base?.fontSize, undefined);
  run({ type: 'toggleHidden', id: btn });
  assert.equal(findNode(doc().root, btn)!.hidden!.mobile, true);
  run({ type: 'setDevice', device: 'base' });

  // undo / redo
  run({ type: 'undo' }); assert.ok(!findNode(doc().root, btn)!.hidden?.mobile);
  run({ type: 'redo' }); assert.equal(findNode(doc().root, btn)!.hidden!.mobile, true);

  // copy / paste (new ids for the whole subtree) and duplicate
  run({ type: 'select', id: btn });
  run({ type: 'copy' });
  run({ type: 'paste' });
  const pasted = s.selectedId!;
  assert.notEqual(pasted, btn);
  assert.equal(findNode(doc().root, pasted)!.type, 'button');
  assert.notEqual(findNode(doc().root, pasted)!.children[0].id, label);
  assert.equal(findNode(doc().root, pasted)!.children[0].props.text, 'Buy now');
  run({ type: 'duplicate', id: pasted });
  assert.notEqual(s.selectedId, pasted);
  assert.equal(findNode(doc().root, stack)!.children.length, 3);

  // remove moves selection to a neighbour, root cannot be removed
  run({ type: 'remove', id: s.selectedId! });
  assert.equal(findNode(doc().root, stack)!.children.length, 2);
  assert.ok(s.selectedId);
  run({ type: 'remove', id: doc().root.id }); assert.ok(s.error);

  // lock blocks edits
  run({ type: 'toggleLock', id: stack });
  run({ type: 'updateProps', id: label, patch: { text: 'nope' } });
  assert.ok(s.error);
  run({ type: 'toggleLock', id: stack });

  // replace document (e.g. after loading a draft)
  run({ type: 'replaceDocument', document: page });
  assert.equal(doc(), page); assert.equal(s.selectedId, null);

  // shortcuts
  const k = (key: string, o: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; typing: boolean }> = {}) =>
    shortcutToAction({ key, ctrlKey: false, metaKey: false, shiftKey: false, typing: false, ...o }, 'x');
  assert.deepEqual(k('z', { ctrlKey: true }), { type: 'undo' });
  assert.deepEqual(k('z', { metaKey: true, shiftKey: true }), { type: 'redo' });
  assert.deepEqual(k('Delete'), { type: 'remove', id: 'x' });
  assert.deepEqual(k('d', { ctrlKey: true }), { type: 'duplicate', id: 'x' });
  assert.equal(k('Delete', { typing: true }), null);
  assert.equal(shortcutToAction({ key: 'Delete', ctrlKey: false, metaKey: false, shiftKey: false, typing: false }, null), null);
});
