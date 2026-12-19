'use client';

import { useEffect, useState } from 'react';
import type { Dispatch } from 'react';
import type { BuilderNode, ComponentRegistry } from '@storeway/builder-sdk';
import { findNode } from '@storeway/builder-sdk';
import type { EditorAction, EditorState } from '@/engine/editor';
import { DEVICES, STYLE_SECTIONS } from './constants';
import type { StyleFieldDef } from './constants';

const input = 'w-full rounded border border-neutral-300 px-2 py-1 text-sm';

function PropField({ name, value, onCommit }: { name: string; value: unknown; onCommit: (v: unknown) => void }) {
  const [draft, setDraft] = useState(String(value ?? ''));
  useEffect(() => setDraft(String(value ?? '')), [value]);

  if (typeof value === 'boolean') {
    return (
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={value} onChange={(e) => onCommit(e.target.checked)} /> {name}
      </label>
    );
  }
  if (name === 'level') {
    return (
      <select className={input} value={String(value)} onChange={(e) => onCommit(Number(e.target.value))}>
        {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>H{n}</option>)}
      </select>
    );
  }
  if (name === 'as') {
    return (
      <select className={input} value={String(value)} onChange={(e) => onCommit(e.target.value)}>
        <option value="p">Paragraph</option>
        <option value="span">Inline</option>
      </select>
    );
  }
  const isNumber = typeof value === 'number';
  const commit = () => {
    const next = isNumber ? Number(draft) : draft;
    if (!(isNumber && Number.isNaN(next)) && next !== value) onCommit(next);
  };
  return name === 'text' ? (
    <textarea className={input} rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} />
  ) : (
    <input
      className={input}
      type={isNumber ? 'number' : 'text'}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
    />
  );
}

function StyleField({
  def,
  value,
  inherited,
  onCommit,
}: {
  def: StyleFieldDef;
  value: string;
  inherited: string;
  onCommit: (v: string | null) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const v = draft.trim();
    if (v !== value) onCommit(v === '' ? null : v);
  };
  const listId = `presets-${def.key}`;

  return (
    <label className="grid grid-cols-[96px_1fr] items-center gap-2">
      <span className="truncate text-xs text-neutral-600">{def.label}</span>
      {def.kind === 'select' ? (
        <select className={input} value={value} onChange={(e) => onCommit(e.target.value || null)}>
          <option value="">{inherited ? `inherit (${inherited})` : 'default'}</option>
          {def.options!.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <span className="flex gap-1">
          {def.kind === 'color' && (
            <input
              type="color"
              className="h-7 w-8 shrink-0 rounded border"
              value={/^#[0-9a-f]{6}$/i.test(draft) ? draft : '#000000'}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
            />
          )}
          <input
            className={input}
            list={def.presets ? listId : undefined}
            value={draft}
            placeholder={inherited || ''}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          />
          {def.presets && <datalist id={listId}>{def.presets.map((p) => <option key={p} value={p} />)}</datalist>}
        </span>
      )}
    </label>
  );
}

export function Inspector({
  state,
  dispatch,
  registry,
}: {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  registry: ComponentRegistry;
}) {
  const [tab, setTab] = useState<'content' | 'style' | 'advanced'>('content');
  const doc = state.history.present;
  const node: BuilderNode | null = state.selectedId ? findNode(doc.root, state.selectedId) : null;

  if (!node) {
    return <p className="p-4 text-neutral-500">Select something on the page or in the layers to edit it.</p>;
  }

  const def = registry.get(node.type);
  const device = DEVICES.find((d) => d.id === state.device)!;
  const styleHere = node.style[state.device] ?? {};
  const styleBase = node.style.base ?? {};
  // props to show: what the component defines plus anything already set
  const propKeys = [...new Set([...Object.keys(def?.defaultProps ?? {}), ...Object.keys(node.props)])];

  return (
    <div className="text-sm">
      <div className="border-b p-3">
        <div className="font-semibold">{def?.label ?? node.type}</div>
        <div className="text-xs text-neutral-500">
          Editing {device.label.toLowerCase()}. {device.hint}.
        </div>
      </div>
      <div className="flex border-b">
        {(['content', 'style', 'advanced'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 px-2 py-2 capitalize ${tab === t ? 'border-b-2 border-blue-600 font-semibold' : 'text-neutral-500'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="space-y-3 p-3">
        {tab === 'content' && (
          propKeys.length === 0 ? (
            <p className="text-neutral-500">This component has no content settings. Use Style or drop things inside it.</p>
          ) : (
            propKeys.map((k) => (
              <div key={`${node.id}:${k}`}>
                {typeof node.props[k] !== 'boolean' && <div className="mb-1 text-xs capitalize text-neutral-600">{k}</div>}
                <PropField
                  name={k}
                  value={node.props[k] ?? def?.defaultProps[k] ?? ''}
                  onCommit={(v) => dispatch({ type: 'updateProps', id: node.id, patch: { [k]: v } })}
                />
              </div>
            ))
          )
        )}

        {tab === 'style' &&
          STYLE_SECTIONS.map((section) => (
            <details key={section.title} open={section.title === 'Layout' || section.title === 'Typography'}>
              <summary className="cursor-pointer py-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {section.title}
              </summary>
              <div className="space-y-2 pt-2">
                {section.fields.map((f) => (
                  <StyleField
                    key={`${node.id}:${state.device}:${f.key}`}
                    def={f}
                    value={styleHere[f.key] !== undefined ? String(styleHere[f.key]) : ''}
                    inherited={state.device !== 'base' && styleBase[f.key] !== undefined ? String(styleBase[f.key]) : ''}
                    onCommit={(v) => dispatch({ type: 'updateStyle', id: node.id, patch: { [f.key]: v } })}
                  />
                ))}
              </div>
            </details>
          ))}

        {tab === 'advanced' && (
          <>
            <div>
              <div className="mb-1 text-xs text-neutral-600">Layer name</div>
              <PropField name="name" value={node.name ?? ''} onCommit={(v) => dispatch({ type: 'rename', id: node.id, name: String(v) })} />
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!!node.hidden?.[state.device]} onChange={() => dispatch({ type: 'toggleHidden', id: node.id })} />
              Hide on {device.label.toLowerCase()}
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!!node.locked} onChange={() => dispatch({ type: 'toggleLock', id: node.id })} />
              Locked
            </label>
            <div className="flex gap-2 pt-2">
              <button type="button" className="rounded border px-3 py-1" onClick={() => dispatch({ type: 'duplicate', id: node.id })}>
                Duplicate
              </button>
              {node.id !== doc.root.id && (
                <button type="button" className="rounded border border-red-300 px-3 py-1 text-red-700" onClick={() => dispatch({ type: 'remove', id: node.id })}>
                  Delete
                </button>
              )}
            </div>
            <p className="break-all text-[11px] text-neutral-400">id: {node.id}</p>
          </>
        )}
      </div>
    </div>
  );
}
