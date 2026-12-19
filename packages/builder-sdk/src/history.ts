import type { PageDocument } from './types';

export interface History {
  past: PageDocument[];
  present: PageDocument;
  future: PageDocument[];
}

const LIMIT = 100;

export const createHistory = (doc: PageDocument): History => ({ past: [], present: doc, future: [] });

/** Every editor action produces a new immutable document, so undo/redo is just a stack of them. */
export function commit(h: History, next: PageDocument): History {
  if (next === h.present) return h;
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [] };
}

export function undo(h: History): History {
  if (!h.past.length) return h;
  const previous = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  if (!h.future.length) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest };
}
