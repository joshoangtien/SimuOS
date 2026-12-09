import { create } from 'zustand';
import { copy, FsError, getNode, move } from './vfs';

interface ClipState {
  mode: 'copy' | 'cut' | null;
  ids: string[];
}

export const useFileClipboard = create<ClipState>(() => ({ mode: null, ids: [] }));

export function clipCopy(ids: string[]) {
  useFileClipboard.setState({ mode: 'copy', ids });
}
export function clipCut(ids: string[]) {
  useFileClipboard.setState({ mode: 'cut', ids });
}

/** Pastes into a folder; returns the new node ids. */
export function clipPaste(targetDirId: string): string[] {
  const { mode, ids } = useFileClipboard.getState();
  if (!mode) return [];
  const out: string[] = [];
  const errors: string[] = [];
  for (const id of ids) {
    if (!getNode(id)) continue;
    try {
      out.push(mode === 'copy' ? copy(id, targetDirId).id : move(id, targetDirId).id);
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  if (mode === 'cut') useFileClipboard.setState({ mode: null, ids: [] });
  if (errors.length) throw new FsError(errors[0]);
  return out;
}
