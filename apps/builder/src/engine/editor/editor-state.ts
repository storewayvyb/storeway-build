import type { Breakpoint, BuilderNode, ComponentRegistry, IdFactory, PageDocument } from '@storeway/builder-sdk';
import {
  BuilderError, cloneWithNewIds, commit, createHistory, duplicateNode, findNode, findParent, insertNode,
  moveNode, redo, removeNode, renameNode, setHidden, undo, updateProps, updateStyle,
} from '@storeway/builder-sdk';
import type { History } from '@storeway/builder-sdk';

export interface EditorState {
  history: History;
  selectedId: string | null;
  device: Breakpoint;
  clipboard: BuilderNode | null;
  /** Last rejected action (e.g. an invalid drop). The UI shows it briefly. */
  error: string | null;
  /** Bumped on every document change so autosave can tell something changed. */
  revision: number;
}

export type EditorAction =
  | { type: 'select'; id: string | null }
  | { type: 'setDevice'; device: Breakpoint }
  | { type: 'insert'; nodeType: string; parentId: string; index: number }
  | { type: 'move'; id: string; parentId: string; index: number }
  | { type: 'remove'; id: string }
  | { type: 'duplicate'; id: string }
  | { type: 'updateProps'; id: string; patch: Record<string, unknown> }
  | { type: 'updateStyle'; id: string; patch: Record<string, string | number | null>; breakpoint?: Breakpoint }
  | { type: 'rename'; id: string; name: string }
  | { type: 'toggleHidden'; id: string }
  | { type: 'toggleLock'; id: string }
  | { type: 'copy' }
  | { type: 'paste' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'replaceDocument'; document: PageDocument }
  | { type: 'clearError' };

export function createEditorState(document: PageDocument): EditorState {
  return { history: createHistory(document), selectedId: null, device: 'base', clipboard: null, error: null, revision: 0 };
}

/** Replace one node by id (used for lock toggling, which is not a history-tracked style edit). */
function mapDoc(doc: PageDocument, id: string, fn: (n: BuilderNode) => BuilderNode): PageDocument {
  const go = (n: BuilderNode): BuilderNode =>
    n.id === id ? fn(n) : { ...n, children: n.children.map(go) };
  return { ...doc, root: go(doc.root) };
}

export function createEditorReducer(registry: ComponentRegistry, newId: IdFactory) {
  return function reducer(state: EditorState, action: EditorAction): EditorState {
    const doc = state.history.present;
    const apply = (next: PageDocument, selectedId: string | null = state.selectedId): EditorState => ({
      ...state,
      history: commit(state.history, next),
      selectedId,
      error: null,
      revision: next === doc ? state.revision : state.revision + 1,
    });

    try {
      switch (action.type) {
        case 'select':
          return { ...state, selectedId: action.id && findNode(doc.root, action.id) ? action.id : null };
        case 'setDevice':
          return { ...state, device: action.device };
        case 'clearError':
          return { ...state, error: null };

        case 'insert': {
          const node = registry.create(action.nodeType, newId);
          return apply(insertNode(doc, registry, action.parentId, action.index, node), node.id);
        }
        case 'move':
          return apply(moveNode(doc, registry, action.id, action.parentId, action.index), action.id);
        case 'remove': {
          const loc = findParent(doc.root, action.id);
          const next = removeNode(doc, action.id);
          // keep the selection near where the node was
          const sibling = loc ? loc.parent.children[loc.index + 1] ?? loc.parent.children[loc.index - 1] : undefined;
          return apply(next, sibling?.id ?? loc?.parent.id ?? null);
        }
        case 'duplicate': {
          const loc = findParent(doc.root, action.id);
          const next = duplicateNode(doc, registry, action.id, newId);
          const copy = loc ? findParent(next.root, action.id) : null;
          const created = copy ? copy.parent.children[copy.index + 1] : undefined;
          return apply(next, created?.id ?? state.selectedId);
        }
        case 'updateProps':
          return apply(updateProps(doc, registry, action.id, action.patch));
        case 'updateStyle':
          return apply(updateStyle(doc, action.id, action.breakpoint ?? state.device, action.patch));
        case 'rename':
          return apply(renameNode(doc, action.id, action.name));
        case 'toggleHidden': {
          const n = findNode(doc.root, action.id);
          if (!n) return state;
          return apply(setHidden(doc, action.id, state.device, !n.hidden?.[state.device]));
        }
        case 'toggleLock': {
          const n = findNode(doc.root, action.id);
          if (!n) return state;
          return apply(mapDoc(doc, action.id, (x) => ({ ...x, locked: !x.locked })));
        }

        case 'copy': {
          const n = state.selectedId ? findNode(doc.root, state.selectedId) : null;
          return n && n.id !== doc.root.id ? { ...state, clipboard: structuredClone(n) } : state;
        }
        case 'paste': {
          if (!state.clipboard) return state;
          const copy = cloneWithNewIds(state.clipboard, newId);
          // paste inside the selected container, otherwise right after the selected node
          const sel = state.selectedId ? findNode(doc.root, state.selectedId) : null;
          if (sel && registry.canNest(sel.type, copy.type)) {
            return apply(insertNode(doc, registry, sel.id, sel.children.length, copy), copy.id);
          }
          const loc = sel ? findParent(doc.root, sel.id) : null;
          if (loc) return apply(insertNode(doc, registry, loc.parent.id, loc.index + 1, copy), copy.id);
          return apply(insertNode(doc, registry, doc.root.id, doc.root.children.length, copy), copy.id);
        }

        case 'undo': {
          const history = undo(state.history);
          return { ...state, history, selectedId: keep(history.present, state.selectedId), revision: state.revision + 1 };
        }
        case 'redo': {
          const history = redo(state.history);
          return { ...state, history, selectedId: keep(history.present, state.selectedId), revision: state.revision + 1 };
        }
        case 'replaceDocument':
          return { ...createEditorState(action.document), device: state.device };
      }
    } catch (e) {
      if (e instanceof BuilderError) return { ...state, error: e.message };
      throw e;
    }
  };
}

const keep = (doc: PageDocument, id: string | null) => (id && findNode(doc.root, id) ? id : null);
