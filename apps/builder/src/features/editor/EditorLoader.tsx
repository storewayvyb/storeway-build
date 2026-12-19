'use client';

import { useEffect, useState } from 'react';
import type { PageDocument } from '@storeway/builder-sdk';
import { AuthRequiredError } from '@/lib/auth';
import { getPage } from '@/lib/pages-api';
import type { PageRecord } from '@/lib/pages-api';
import { EditorShell } from './EditorShell';
import { backupKey } from './useAutosave';

interface Backup { document: PageDocument; savedAt: number }

export function EditorLoader({ storeId, pageId }: { storeId: string; pageId: string }) {
  const [page, setPage] = useState<PageRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [choice, setChoice] = useState<'restore' | 'discard' | null>(null);

  useEffect(() => {
    getPage(storeId, pageId)
      .then((p) => {
        setPage(p);
        try {
          const raw = localStorage.getItem(backupKey(pageId));
          if (raw) {
            const b = JSON.parse(raw) as Backup;
            // only offer it when it is newer than what the server has and actually different
            if (b.savedAt > Date.parse(p.updatedAt) && JSON.stringify(b.document) !== JSON.stringify(p.document)) setBackup(b);
          }
        } catch { /* ignore a corrupt backup */ }
      })
      .catch((e: unknown) => {
        if (e instanceof AuthRequiredError) {
          window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        setError(e instanceof Error ? e.message : 'Could not load the page');
      });
  }, [storeId, pageId]);

  if (error) return <p className="p-6 text-red-600">{error}</p>;
  if (!page) return <p className="p-6">Loading editor…</p>;

  if (backup && !choice) {
    return (
      <div className="mx-auto mt-24 max-w-md rounded border bg-white p-6 text-sm">
        <p className="mb-4 font-semibold">We found unsaved changes from {new Date(backup.savedAt).toLocaleString()}.</p>
        <div className="flex gap-2">
          <button type="button" className="rounded bg-blue-600 px-4 py-2 text-white" onClick={() => setChoice('restore')}>
            Restore them
          </button>
          <button
            type="button"
            className="rounded border px-4 py-2"
            onClick={() => {
              try { localStorage.removeItem(backupKey(pageId)); } catch { /* ignore */ }
              setChoice('discard');
            }}
          >
            Discard
          </button>
        </div>
      </div>
    );
  }

  return (
    <EditorShell
      storeId={storeId}
      pageId={pageId}
      title={page.title}
      initialDocument={choice === 'restore' && backup ? backup.document : page.document}
      updatedAt={page.updatedAt}
    />
  );
}
