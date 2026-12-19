'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PageDocument } from '@storeway/builder-sdk';
import { ConflictError, saveDraft } from '@/lib/pages-api';

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

export const backupKey = (pageId: string) => `sw-draft:${pageId}`;

/**
 * Saves the draft shortly after the last change. Every change is also copied to localStorage
 * straight away, so a crash or closed tab can be recovered next time.
 */
export function useAutosave(opts: {
  storeId: string;
  pageId: string;
  document: PageDocument;
  revision: number;
  baseUpdatedAt: string;
}) {
  const { storeId, pageId, document, revision } = opts;
  const [status, setStatus] = useState<SaveStatus>('saved');
  const savedRevision = useRef(revision);
  const updatedAt = useRef(opts.baseUpdatedAt);
  const docRef = useRef(document);
  const revRef = useRef(revision);
  docRef.current = document;
  revRef.current = revision;

  const flush = useCallback(async (): Promise<boolean> => {
    if (revRef.current === savedRevision.current) return true;
    const rev = revRef.current;
    setStatus('saving');
    try {
      const res = await saveDraft(storeId, pageId, docRef.current, updatedAt.current);
      updatedAt.current = res.updatedAt;
      savedRevision.current = rev;
      setStatus(revRef.current === rev ? 'saved' : 'dirty');
      try { localStorage.removeItem(backupKey(pageId)); } catch { /* storage may be unavailable */ }
      return true;
    } catch (e) {
      setStatus(e instanceof ConflictError ? 'conflict' : 'error');
      return false;
    }
  }, [storeId, pageId]);

  useEffect(() => {
    if (revision === savedRevision.current) return;
    setStatus('dirty');
    try {
      localStorage.setItem(backupKey(pageId), JSON.stringify({ document, savedAt: Date.now() }));
    } catch { /* storage may be unavailable */ }
    const t = setTimeout(() => { void flush(); }, 1500);
    return () => clearTimeout(t);
  }, [revision, document, pageId, flush]);

  // warn before closing the tab with unsaved changes
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (revRef.current !== savedRevision.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  return { status, flush };
}
