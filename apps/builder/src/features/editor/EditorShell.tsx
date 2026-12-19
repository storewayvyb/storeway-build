'use client';

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { ComponentRegistry, CORE_COMPONENTS } from '@storeway/builder-sdk';
import type { PageDocument } from '@storeway/builder-sdk';
import { createEditorReducer, createEditorState, shortcutToAction } from '@/engine/editor';
import { publishPage } from '@/lib/pages-api';
import { Canvas } from './Canvas';
import { ComponentLibrary } from './ComponentLibrary';
import { DragProvider } from './drag-context';
import { Inspector } from './Inspector';
import { LayersPanel } from './LayersPanel';
import { Toolbar } from './Toolbar';
import { useAutosave } from './useAutosave';

export function EditorShell({
  storeId,
  pageId,
  title,
  initialDocument,
  updatedAt,
}: {
  storeId: string;
  pageId: string;
  title: string;
  initialDocument: PageDocument;
  updatedAt: string;
}) {
  const registry = useMemo(() => new ComponentRegistry(CORE_COMPONENTS), []);
  const reducer = useMemo(() => createEditorReducer(registry, () => crypto.randomUUID()), [registry]);
  const [state, dispatch] = useReducer(reducer, initialDocument, createEditorState);
  const [preview, setPreview] = useState(false);
  const [leftTab, setLeftTab] = useState<'add' | 'layers'>('add');
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const { status, flush } = useAutosave({
    storeId,
    pageId,
    document: state.history.present,
    revision: state.revision,
    baseUpdatedAt: updatedAt,
  });

  // keyboard shortcuts, both from the editor window and from inside the canvas frame
  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const action = shortcutToAction(
        { key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, typing },
        state.selectedId,
      );
      if (action) {
        e.preventDefault();
        dispatch(action);
      }
    },
    [state.selectedId],
  );
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  // rejected actions (e.g. an invalid drop) show briefly
  useEffect(() => {
    if (!state.error) return;
    setNotice(state.error);
    const t = setTimeout(() => { setNotice(null); dispatch({ type: 'clearError' }); }, 3500);
    return () => clearTimeout(t);
  }, [state.error]);

  const publish = async () => {
    setPublishing(true);
    try {
      if (!(await flush())) throw new Error('Fix the save problem before publishing');
      const res = await publishPage(storeId, pageId);
      setNotice(`Published version ${res.number}`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Publish failed');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <DragProvider>
      <div className="flex h-screen flex-col bg-neutral-100 text-sm text-neutral-900">
        <Toolbar
          state={state}
          dispatch={dispatch}
          preview={preview}
          setPreview={setPreview}
          status={status}
          onPublish={publish}
          publishing={publishing}
          title={title}
        />
        <div className="flex min-h-0 flex-1">
          {!preview && (
            <aside className="flex w-72 shrink-0 flex-col border-r bg-white">
              <div className="flex border-b">
                {(['add', 'layers'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setLeftTab(t)}
                    className={`flex-1 px-2 py-2 capitalize ${leftTab === t ? 'border-b-2 border-blue-600 font-semibold' : 'text-neutral-500'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {leftTab === 'add' ? (
                  <ComponentLibrary state={state} dispatch={dispatch} registry={registry} />
                ) : (
                  <LayersPanel state={state} dispatch={dispatch} registry={registry} />
                )}
              </div>
            </aside>
          )}
          <main className="min-w-0 flex-1">
            <Canvas state={state} dispatch={dispatch} registry={registry} preview={preview} onKeyDown={onKeyDown} />
          </main>
          {!preview && (
            <aside className="w-80 shrink-0 overflow-y-auto border-l bg-white">
              <Inspector state={state} dispatch={dispatch} registry={registry} />
            </aside>
          )}
        </div>
        {notice && (
          <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded bg-neutral-900 px-4 py-2 text-white shadow">
            {notice}
          </div>
        )}
      </div>
    </DragProvider>
  );
}
