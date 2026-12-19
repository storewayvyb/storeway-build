'use client';

import type { Dispatch } from 'react';
import type { EditorAction, EditorState } from '@/engine/editor';
import type { SaveStatus } from './useAutosave';
import { DEVICES } from './constants';

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'All changes saved',
  dirty: 'Unsaved changes…',
  saving: 'Saving…',
  error: 'Could not save. Retrying on next change',
  conflict: 'Saved elsewhere. Reload to get the latest',
};

export function Toolbar({
  state,
  dispatch,
  preview,
  setPreview,
  status,
  onPublish,
  publishing,
  title,
}: {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  preview: boolean;
  setPreview: (v: boolean) => void;
  status: SaveStatus;
  onPublish: () => void;
  publishing: boolean;
  title: string;
}) {
  const btn = 'rounded border px-3 py-1 disabled:opacity-40';
  return (
    <header className="flex items-center gap-3 border-b bg-white px-3 py-2">
      <div className="mr-2 font-semibold">{title}</div>
      <button type="button" className={btn} disabled={!state.history.past.length} onClick={() => dispatch({ type: 'undo' })}>
        Undo
      </button>
      <button type="button" className={btn} disabled={!state.history.future.length} onClick={() => dispatch({ type: 'redo' })}>
        Redo
      </button>
      <div className="mx-auto flex overflow-hidden rounded border">
        {DEVICES.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => dispatch({ type: 'setDevice', device: d.id })}
            className={`px-3 py-1 ${state.device === d.id ? 'bg-neutral-900 text-white' : 'bg-white'}`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <span className={`text-xs ${status === 'error' || status === 'conflict' ? 'text-red-600' : 'text-neutral-500'}`}>
        {STATUS_TEXT[status]}
      </span>
      <button type="button" className={btn} onClick={() => setPreview(!preview)}>
        {preview ? 'Back to editing' : 'Preview'}
      </button>
      <button
        type="button"
        className="rounded bg-blue-600 px-4 py-1 text-white disabled:opacity-40"
        disabled={publishing || status === 'conflict'}
        onClick={onPublish}
      >
        {publishing ? 'Publishing…' : 'Publish'}
      </button>
    </header>
  );
}
