'use client';

import type { Dispatch } from 'react';
import type { ComponentRegistry } from '@storeway/builder-sdk';
import { resolveDrop } from '@/engine/editor';
import type { EditorAction, EditorState } from '@/engine/editor';
import { useDrag } from './drag-context';

export function ComponentLibrary({
  state,
  dispatch,
  registry,
}: {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  registry: ComponentRegistry;
}) {
  const drag = useDrag();
  const doc = state.history.present;

  const groups = new Map<string, ReturnType<ComponentRegistry['list']>>();
  for (const def of registry.list()) {
    if (def.type === 'page') continue; // the page root is created with the document
    groups.set(def.category, [...(groups.get(def.category) ?? []), def]);
  }

  // click = add into the selected container (or the nearest place that accepts it)
  const addByClick = (type: string) => {
    const target = resolveDrop(doc, registry, { kind: 'new', type }, state.selectedId ?? doc.root.id, 'inside');
    if (target) dispatch({ type: 'insert', nodeType: type, parentId: target.parentId, index: target.index });
  };

  return (
    <div className="space-y-4 p-3">
      <p className="text-xs text-neutral-500">Drag onto the page or the layers, or click to add.</p>
      {[...groups.entries()].map(([category, defs]) => (
        <div key={category}>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">{category}</h3>
          <div className="grid grid-cols-2 gap-2">
            {defs.map((def) => (
              <button
                key={def.type}
                type="button"
                draggable
                onDragStart={(e) => {
                  drag.current = { kind: 'new', type: def.type };
                  e.dataTransfer.effectAllowed = 'copy';
                  e.dataTransfer.setData('text/plain', def.type);
                }}
                onDragEnd={() => { drag.current = null; }}
                onClick={() => addByClick(def.type)}
                className="rounded border bg-white px-2 py-2 text-left hover:border-blue-500 hover:bg-blue-50"
              >
                {def.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
