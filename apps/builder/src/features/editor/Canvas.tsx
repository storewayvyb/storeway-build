'use client';

import { useMemo, useState } from 'react';
import type { DragEvent as ReactDragEvent, Dispatch } from 'react';
import { PageRenderer } from '@storeway/renderer';
import type { EditorOptions } from '@storeway/renderer';
import type { ComponentRegistry } from '@storeway/builder-sdk';
import { findNode, findParent } from '@storeway/builder-sdk';
import { axisOf, dragTypeOf, dropToAction, resolveDrop, zoneFromPoint } from '@/engine/editor';
import type { DropTarget, EditorAction, EditorState } from '@/engine/editor';
import { DEVICES } from './constants';
import { DeviceFrame } from './DeviceFrame';
import { useDrag } from './drag-context';

interface Indicator {
  kind: 'line' | 'box';
  rect: { left: number; top: number; width: number; height: number };
  target: DropTarget;
}

const SAMPLE_DATA = {
  store: { name: 'Your store' },
  product: { title: 'Sample product', price: '₦10,000' },
};

export function Canvas({
  state,
  dispatch,
  registry,
  preview,
  onKeyDown,
}: {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  registry: ComponentRegistry;
  preview: boolean;
  onKeyDown: (e: KeyboardEvent) => void;
}) {
  const drag = useDrag();
  const doc = state.history.present;
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  const device = DEVICES.find((d) => d.id === state.device)!;

  // Double click on text or heading: edit it right on the page. The text inside a button is
  // its own node, so this works for button labels too.
  const startInlineEdit = (id: string, el: HTMLElement) => {
    const node = findNode(doc.root, id);
    if (!node || (node.type !== 'text' && node.type !== 'heading') || node.bindings?.text) return;
    el.setAttribute('contenteditable', 'plaintext-only');
    el.draggable = false;
    el.focus();
    const finish = () => {
      el.removeEventListener('blur', finish);
      el.removeEventListener('keydown', keys);
      el.removeAttribute('contenteditable');
      el.draggable = true;
      const text = el.textContent ?? '';
      if (text !== node.props.text) dispatch({ type: 'updateProps', id, patch: { text } });
    };
    const keys = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || (ev.key === 'Enter' && node.type === 'heading')) {
        ev.preventDefault();
        el.blur();
      }
    };
    el.addEventListener('blur', finish);
    el.addEventListener('keydown', keys);
  };

  const editor: EditorOptions | undefined = useMemo(
    () =>
      preview
        ? undefined
        : {
            selectedId: state.selectedId,
            showHidden: true,
            onSelect: (id) => dispatch({ type: 'select', id }),
            onDragStart: (id, e) => {
              const ev = e as ReactDragEvent;
              drag.current = { kind: 'move', id };
              ev.dataTransfer.effectAllowed = 'move';
              ev.dataTransfer.setData('text/plain', id);
            },
            onDragEnd: () => {
              drag.current = null;
              setIndicator(null);
            },
            onDoubleClick: (id, e) => startInlineEdit(id, (e as ReactDragEvent).currentTarget as HTMLElement),
          },
    // startInlineEdit reads the latest document through `doc`
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preview, state.selectedId, doc, dispatch, drag],
  );

  const onDragOver = (e: ReactDragEvent) => {
    const payload = drag.current;
    if (!payload || preview) return;
    const dragType = dragTypeOf(doc, payload);
    const hit = (e.target as HTMLElement).closest?.('[data-node-id]') as HTMLElement | null;
    const ownerDoc = (e.target as HTMLElement).ownerDocument;
    const el = hit ?? (ownerDoc.querySelector(`[data-node-id="${CSS.escape(doc.root.id)}"]`) as HTMLElement | null);
    if (!el || !dragType) return;
    const targetId = el.dataset.nodeId!;
    const node = findNode(doc.root, targetId);
    if (!node) return;
    const parent = findParent(doc.root, targetId)?.parent;
    const rect = el.getBoundingClientRect();
    const axis = axisOf(parent);
    const zone = zoneFromPoint(rect, { x: e.clientX, y: e.clientY }, axis, registry.canNest(node.type, dragType));
    const res = resolveDrop(doc, registry, payload, targetId, zone);
    if (!res) {
      setIndicator(null);
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = payload.kind === 'new' ? 'copy' : 'move';
    if (res.zone === 'inside') {
      const pe = ownerDoc.querySelector(`[data-node-id="${CSS.escape(res.parentId)}"]`) as HTMLElement | null;
      const r = (pe ?? el).getBoundingClientRect();
      setIndicator({ kind: 'box', rect: { left: r.left, top: r.top, width: r.width, height: r.height }, target: res });
    } else {
      const te = ownerDoc.querySelector(`[data-node-id="${CSS.escape(res.targetId)}"]`) as HTMLElement | null;
      const r = (te ?? el).getBoundingClientRect();
      const before = res.zone === 'before';
      const rr =
        axis === 'x'
          ? { left: before ? r.left : r.right - 3, top: r.top, width: 3, height: r.height }
          : { left: r.left, top: before ? r.top : r.bottom - 3, width: r.width, height: 3 };
      setIndicator({ kind: 'line', rect: rr, target: res });
    }
  };

  const onDrop = (e: ReactDragEvent) => {
    const payload = drag.current;
    if (!payload || !indicator) return;
    e.preventDefault();
    dispatch(dropToAction(payload, indicator.target));
    drag.current = null;
    setIndicator(null);
  };

  return (
    <div className="h-full overflow-auto bg-neutral-200 p-4">
      <DeviceFrame width={device.width} onKeyDown={onKeyDown}>
        <div
          onDragOver={onDragOver}
          onDrop={onDrop}
          onDragLeave={(e) => { if (!e.relatedTarget) setIndicator(null); }}
          onClick={(e) => {
            // click on empty space around the page clears the selection
            if (!preview && e.target === e.currentTarget) dispatch({ type: 'select', id: null });
          }}
        >
          <PageRenderer document={doc} data={SAMPLE_DATA} editor={editor} />
          {indicator && (
            <div
              className={`sw-drop ${indicator.kind === 'line' ? 'sw-drop-line' : 'sw-drop-box'}`}
              style={indicator.rect}
            />
          )}
        </div>
      </DeviceFrame>
    </div>
  );
}
