import { create } from 'zustand';
import type { FsNode } from './types';
import { queueDelete, queueNode } from './sync';

export const ROOT_ID = 'root';

interface VfsState {
  nodes: Record<string, FsNode>;
  /** Bumped on every mutation; used to memoize derived indexes. */
  rev: number;
}

export const useVfs = create<VfsState>(() => ({ nodes: {}, rev: 0 }));

let caseInsensitive = true;
let trashPath = '/$Recycle.Bin';

export function configureVfs(opts: { caseInsensitive: boolean; trashPath: string }) {
  caseInsensitive = opts.caseInsensitive;
  trashPath = opts.trashPath;
}

export class FsError extends Error {}

const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
const norm = (n: string) => (caseInsensitive ? n.toLowerCase() : n);

// ---------- children index (memoized by rev) ----------
let indexRev = -1;
let index = new Map<string, FsNode[]>();
function childIndex() {
  const { nodes, rev } = useVfs.getState();
  if (rev !== indexRev) {
    index = new Map();
    for (const n of Object.values(nodes)) {
      if (n.parentId === null) continue;
      let arr = index.get(n.parentId);
      if (!arr) index.set(n.parentId, (arr = []));
      arr.push(n);
    }
    indexRev = rev;
  }
  return index;
}

function commit(changed: FsNode[], removed: string[] = []) {
  useVfs.setState((s) => {
    const nodes = { ...s.nodes };
    for (const n of changed) nodes[n.id] = n;
    for (const id of removed) delete nodes[id];
    return { nodes, rev: s.rev + 1 };
  });
  for (const n of changed) queueNode(n);
  for (const id of removed) queueDelete(id);
}

// ---------- queries ----------
export function getNode(id: string | null | undefined): FsNode | undefined {
  return id ? useVfs.getState().nodes[id] : undefined;
}

export function listDir(id: string): FsNode[] {
  return [...(childIndex().get(id) ?? [])];
}

export function findChild(parentId: string, name: string) {
  const k = norm(name);
  return (childIndex().get(parentId) ?? []).find((c) => norm(c.name) === k);
}

export function pathOf(id: string): string {
  const parts: string[] = [];
  let n = getNode(id);
  while (n && n.parentId !== null) {
    parts.unshift(n.name);
    n = getNode(n.parentId);
  }
  return '/' + parts.join('/');
}

export function resolvePath(path: string): FsNode | undefined {
  let cur = getNode(ROOT_ID);
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (!cur) return undefined;
    if (part === '..') {
      cur = getNode(cur.parentId) ?? cur;
      continue;
    }
    cur = findChild(cur.id, part);
  }
  return cur;
}

export function isAncestor(ancestorId: string, id: string) {
  let n = getNode(id);
  while (n) {
    if (n.id === ancestorId) return true;
    n = getNode(n.parentId);
  }
  return false;
}

export function trashDir(): FsNode | undefined {
  return resolvePath(trashPath);
}

export function isInTrash(id: string) {
  const t = trashDir();
  return !!t && t.id !== id && isAncestor(t.id, id);
}

export function extOf(name: string) {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function sizeOf(n: FsNode): number {
  if (n.kind === 'file') {
    const c = n.content ?? '';
    if (c.startsWith('data:')) return Math.floor(((c.length - c.indexOf(',') - 1) * 3) / 4);
    return new Blob([c]).size;
  }
  return listDir(n.id).reduce((a, c) => a + sizeOf(c), 0);
}

export function uniqueName(parentId: string, desired: string, style: 'windows' | 'linux' = 'windows') {
  if (!findChild(parentId, desired)) return desired;
  const dot = desired.lastIndexOf('.');
  const base = dot > 0 ? desired.slice(0, dot) : desired;
  const ext = dot > 0 ? desired.slice(dot) : '';
  for (let i = 2; ; i++) {
    const name = style === 'windows' ? `${base} (${i})${ext}` : `${base} ${i}${ext}`;
    if (!findChild(parentId, name)) return name;
  }
}

export function validateName(name: string): string | null {
  if (!name.trim()) return 'The name cannot be empty.';
  if (/[\\/:*?"<>|]/.test(name)) return 'A file name can\'t contain any of the following characters: \\ / : * ? " < > |';
  if (name === '.' || name === '..') return 'Invalid name.';
  return null;
}

/** Recursive search below a directory. */
export function search(rootId: string, query: string, limit = 200): FsNode[] {
  const q = query.toLowerCase();
  const out: FsNode[] = [];
  const walk = (id: string) => {
    for (const c of listDir(id)) {
      if (out.length >= limit) return;
      if (c.name.toLowerCase().includes(q)) out.push(c);
      if (c.kind === 'dir' && !(trashDir()?.id === c.id)) walk(c.id);
    }
  };
  walk(rootId);
  return out;
}

// ---------- mutations ----------
function make(parentId: string, name: string, kind: FsNode['kind'], content: string | null, meta = {}): FsNode {
  const now = Date.now();
  return { id: uid(), parentId, name, kind, content, meta, created: now, modified: now };
}

function assertDir(id: string) {
  const p = getNode(id);
  if (!p || p.kind !== 'dir') throw new FsError('The destination folder does not exist.');
  return p;
}

export function ensureRoot() {
  if (!getNode(ROOT_ID)) {
    const now = Date.now();
    commit([{ id: ROOT_ID, parentId: null, name: '', kind: 'dir', content: null, meta: {}, created: now, modified: now }]);
  }
}

export function mkdir(parentId: string, name: string, meta: Record<string, unknown> = {}): FsNode {
  assertDir(parentId);
  const err = validateName(name);
  if (err) throw new FsError(err);
  if (findChild(parentId, name)) throw new FsError(`"${name}" already exists.`);
  const n = make(parentId, name, 'dir', null, meta);
  commit([n]);
  return n;
}

/** mkdir -p for an absolute path; returns the final directory. */
export function mkdirp(path: string, meta: Record<string, unknown> = {}): FsNode {
  ensureRoot();
  let cur = getNode(ROOT_ID)!;
  for (const part of path.split('/').filter(Boolean)) {
    const next = findChild(cur.id, part);
    if (next) {
      if (next.kind !== 'dir') throw new FsError(`${part} is not a folder.`);
      cur = next;
    } else cur = mkdir(cur.id, part, meta);
  }
  return cur;
}

export function createFile(
  parentId: string,
  name: string,
  content = '',
  meta: Record<string, unknown> = {},
): FsNode {
  assertDir(parentId);
  const err = validateName(name);
  if (err) throw new FsError(err);
  if (findChild(parentId, name)) throw new FsError(`"${name}" already exists.`);
  const n = make(parentId, name, 'file', content, meta);
  commit([n]);
  return n;
}

/** Writes a file at an absolute path, creating it (and parents) when needed. */
export function writePath(path: string, content: string): FsNode {
  const existing = resolvePath(path);
  if (existing) {
    if (existing.kind !== 'file') throw new FsError('Is a directory.');
    return writeFile(existing.id, content);
  }
  const i = path.lastIndexOf('/');
  const dir = mkdirp(path.slice(0, i) || '/');
  return createFile(dir.id, path.slice(i + 1), content);
}

export function writeFile(id: string, content: string): FsNode {
  const n = getNode(id);
  if (!n || n.kind !== 'file') throw new FsError('File not found.');
  const next = { ...n, content, modified: Date.now() };
  commit([next]);
  return next;
}

export function updateMeta(id: string, patch: Record<string, unknown>) {
  const n = getNode(id);
  if (!n) return;
  commit([{ ...n, meta: { ...n.meta, ...patch } }]);
}

export function rename(id: string, name: string): FsNode {
  const n = getNode(id);
  if (!n || n.parentId === null) throw new FsError('Item not found.');
  if (n.meta.system) throw new FsError('This item cannot be renamed.');
  const err = validateName(name);
  if (err) throw new FsError(err);
  const clash = findChild(n.parentId, name);
  if (clash && clash.id !== id) throw new FsError(`There is already a file with the name "${name}".`);
  const next = { ...n, name, modified: Date.now() };
  commit([next]);
  return next;
}

export function move(id: string, newParentId: string, opts: { rename?: boolean } = { rename: true }): FsNode {
  const n = getNode(id);
  if (!n || n.parentId === null) throw new FsError('Item not found.');
  if (n.parentId === newParentId) return n;
  assertDir(newParentId);
  if (n.meta.system) throw new FsError('This item cannot be moved.');
  if (n.kind === 'dir' && isAncestor(id, newParentId))
    throw new FsError('The destination folder is a subfolder of the source folder.');
  let name = n.name;
  if (findChild(newParentId, name)) {
    if (!opts.rename) throw new FsError(`"${name}" already exists in the destination.`);
    name = uniqueName(newParentId, name);
  }
  const next = { ...n, parentId: newParentId, name };
  commit([next]);
  return next;
}

export function copy(id: string, newParentId: string): FsNode {
  const src = getNode(id);
  if (!src) throw new FsError('Item not found.');
  assertDir(newParentId);
  if (src.kind === 'dir' && isAncestor(id, newParentId))
    throw new FsError('The destination folder is a subfolder of the source folder.');
  const created: FsNode[] = [];
  const now = Date.now();
  let name = src.name;
  if (findChild(newParentId, name)) {
    const dot = name.lastIndexOf('.');
    const desired =
      src.kind === 'file' && dot > 0 ? `${name.slice(0, dot)} - Copy${name.slice(dot)}` : `${name} - Copy`;
    name = uniqueName(newParentId, desired);
  }
  const clone = (n: FsNode, parentId: string, nm: string) => {
    const c: FsNode = { ...n, id: uid(), parentId, name: nm, created: now, modified: now, meta: { ...n.meta, system: undefined } };
    created.push(c);
    if (n.kind === 'dir') for (const ch of listDir(n.id)) clone(ch, c.id, ch.name);
    return c;
  };
  const root = clone(src, newParentId, name);
  commit(created);
  return root;
}

/** Permanently deletes a node and all of its descendants. */
export function remove(id: string) {
  const n = getNode(id);
  if (!n || n.parentId === null) return;
  if (n.meta.system) throw new FsError('This item cannot be deleted.');
  const ids: string[] = [];
  const walk = (x: string) => {
    ids.push(x);
    for (const c of listDir(x)) walk(c.id);
  };
  walk(id);
  commit([], ids);
}

export function trash(id: string) {
  const n = getNode(id);
  const t = trashDir();
  if (!n || !t) return remove(id);
  if (n.meta.system) throw new FsError('This item cannot be deleted.');
  if (isInTrash(id)) return remove(id);
  const name = uniqueName(t.id, n.name);
  commit([
    {
      ...n,
      parentId: t.id,
      name,
      meta: { ...n.meta, trashedFrom: n.parentId, trashedName: n.name, trashedAt: Date.now() },
    },
  ]);
}

export function restore(id: string) {
  const n = getNode(id);
  if (!n) return;
  const parent = getNode(n.meta.trashedFrom as string) ?? getNode(ROOT_ID)!;
  const desired = (n.meta.trashedName as string) ?? n.name;
  const meta = { ...n.meta };
  delete meta.trashedFrom;
  delete meta.trashedName;
  delete meta.trashedAt;
  commit([{ ...n, parentId: parent.id, name: uniqueName(parent.id, desired), meta }]);
}

export function emptyTrash() {
  const t = trashDir();
  if (!t) return;
  for (const c of listDir(t.id)) remove(c.id);
}

/** Replace the whole tree (used when loading an environment). Does not sync. */
export function loadNodes(nodes: FsNode[]) {
  const map: Record<string, FsNode> = {};
  for (const n of nodes) map[n.id] = { ...n, meta: n.meta ?? {} };
  useVfs.setState((s) => ({ nodes: map, rev: s.rev + 1 }));
}

/** Subscribe-friendly hook: children of a directory, re-rendered on change. */
export function useDir(id: string | undefined) {
  useVfs((s) => s.rev);
  return id ? listDir(id) : [];
}

export function useNode(id: string | undefined) {
  return useVfs((s) => (id ? s.nodes[id] : undefined));
}
