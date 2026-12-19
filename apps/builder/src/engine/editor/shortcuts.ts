import type { EditorAction } from './editor-state';

export interface KeyInfo {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  /** True when focus is in an input, textarea, select or contentEditable element. */
  typing: boolean;
}

/** Keyboard shortcut -> editor action. Returns null when the key is not ours (or the user is typing). */
export function shortcutToAction(k: KeyInfo, selectedId: string | null): EditorAction | null {
  if (k.typing) return null;
  const mod = k.ctrlKey || k.metaKey;
  const key = k.key.toLowerCase();
  if (mod && key === 'z') return k.shiftKey ? { type: 'redo' } : { type: 'undo' };
  if (mod && key === 'y') return { type: 'redo' };
  if (mod && key === 'c') return { type: 'copy' };
  if (mod && key === 'v') return { type: 'paste' };
  if (mod && key === 'd' && selectedId) return { type: 'duplicate', id: selectedId };
  if ((k.key === 'Delete' || k.key === 'Backspace') && selectedId) return { type: 'remove', id: selectedId };
  if (k.key === 'Escape') return { type: 'select', id: null };
  return null;
}
