'use client';

import { useState } from 'react';
import type { DragEvent, Dispatch } from 'react';
import type { BuilderNode, ComponentRegistry } from '@storeway/builder-sdk';
import { dragTypeOf, dropToAction, resolveDrop, zoneFromPoint } from '@/engine/editor';
import type { DropTarget, EditorAction, EditorState } from '@/engine/editor';
import { useDrag } from './drag-context';

interface Shared {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  registry: ComponentRegistry;
  collapsed: Set<string>;
  toggleCollapsed: (id: string) => void;
  over: DropTarget | null;
  setOver: (t: DropTarget | null) => void;
}

function LayerRow({ node, depth, s }: { node: BuilderNode; depth: number; s: Shared }) {
  const drag = useDrag();
  const doc = s.state.history.present;
  const isRoot = node.id === doc.root.id;
  const selected = s.state.selectedId === node.id;
  const open = !s.collapsed.has(node.id);
  const hiddenHere = !!node.hidden?.[s.state.device];
  const label = node.name || (node.type === 'text' || node.type === 'heading' ? String(node.props.text ?? node.type) : node.type);
  const mark = s.over && s.over.targetId === node.id ? s.over.zone : null;

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    const payload = drag.current;
    if (!payload) return;
    const dragType = dragTypeOf(doc, payload);
    if (!dragType) return;
    const zone = zoneFromPoint(
      e.currentTarget.getBoundingClientRect(),
      { x: e.clientX, y: e.clientY },
      'y',
      s.registry.canNest(node.type, dragType),
    );
    const res = resolveDrop(doc, s.registry, payload, node.id, zone);
    if (!res) return s.setOver(null);
    e.preventDefault();
    e.stopPropagation();
    s.setOver(res);
  };

  return (
    <div>
      <div
        draggable={!isRoot && !node.locked}
        onDragStart={(e) => {
          drag.current = { kind: 'move', id: node.id };
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', node.id);
        }}
        onDragEnd={() => { drag.current = null; s.setOver(null); }}
        onDragOver={onDragOver}
        onDrop={(e) => {
          const payload = drag.current;
          if (!payload || !s.over) return;
          e.preventDefault();
          e.stopPropagation();
          s.dispatch(dropToAction(payload, s.over));
          drag.current = null;
          s.setOver(null);
        }}
        onClick={() => s.dispatch({ type: 'select', id: node.id })}
        className={[
          'flex items-center gap-1 border-y border-transparent py-1 pr-1',
          selected ? 'bg-blue-100' : 'hover:bg-neutral-100',
          mark === 'before' ? '!border-t-blue-600' : '',
          mark === 'after' ? '!border-b-blue-600' : '',
          mark === 'inside' ? 'bg-blue-50 ring-1 ring-blue-500' : '',
          hiddenHere ? 'opacity-50' : '',
        ].join(' ')}
        style={{ paddingLeft: 6 + depth * 14 }}
      >
        <button
          type="button"
          className="w-4 text-neutral-500"
          onClick={(e) => { e.stopPropagation(); s.toggleCollapsed(node.id); }}
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          {node.children.length ? (open ? '▾' : '▸') : ''}
        </button>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className="text-[10px] uppercase text-neutral-400">{node.type}</span>
        <button type="button" title="Hide on this device" onClick={(e) => { e.stopPropagation(); s.dispatch({ type: 'toggleHidden', id: node.id }); }}>
          {hiddenHere ? '🙈' : '👁'}
        </button>
        <button type="button" title="Lock" onClick={(e) => { e.stopPropagation(); s.dispatch({ type: 'toggleLock', id: node.id }); }}>
          {node.locked ? '🔒' : '🔓'}
        </button>
        {!isRoot && (
          <button type="button" title="Delete" onClick={(e) => { e.stopPropagation(); s.dispatch({ type: 'remove', id: node.id }); }}>
            ✕
          </button>
        )}
      </div>
      {open && node.children.map((c) => <LayerRow key={c.id} node={c} depth={depth + 1} s={s} />)}
    </div>
  );
}

export function LayersPanel({
  state,
  dispatch,
  registry,
}: {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  registry: ComponentRegistry;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [over, setOver] = useState<DropTarget | null>(null);
  const toggleCollapsed = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const shared: Shared = { state, dispatch, registry, collapsed, toggleCollapsed, over, setOver };
  return (
    <div className="py-2 text-sm" onDragLeave={(e) => { if (!e.relatedTarget) setOver(null); }}>
      <LayerRow node={state.history.present.root} depth={0} s={shared} />
    </div>
  );
}
