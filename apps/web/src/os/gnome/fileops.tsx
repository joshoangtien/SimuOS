import type { ReactNode } from 'react';
import * as fs from '../../kernel/vfs';
import { allApps, kernelConfig } from '../../kernel/apps';
import { openWindow } from '../../kernel/windows';
import { launchNode } from '../../kernel/runtime';
import { clipCopy, clipCut, clipPaste, useFileClipboard } from '../../kernel/clipboard';
import { setSetting } from '../../kernel/settings';
import { notify } from '../../kernel/notifications';
import type { FsNode } from '../../kernel/types';
import { alertDialog, promptDialog, showDialog, type MenuItem } from './ui';
import { isImageName, NodeIcon, Sym } from './icons';
import { K } from './flavor';
import { posixPaths } from './paths';

export const DND_TYPE = 'application/x-simuos-nodes';

export function fmtSize(b: number) {
  if (b < 1000) return `${b} bytes`;
  if (b < 1000 * 1000) return `${(b / 1000).toFixed(1)} kB`;
  return `${(b / 1000 / 1000).toFixed(1)} MB`;
}

export function fmtDate(t: number) {
  const d = new Date(t);
  const now = new Date();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday ${time}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export function fmtFullDate(t: number) {
  return new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function typeName(n: FsNode) {
  if (n.kind === 'dir') return 'Folder';
  const ext = fs.extOf(n.name);
  const known: Record<string, string> = {
    txt: 'Plain text document',
    md: 'Markdown document',
    py: 'Python script',
    js: 'JavaScript program',
    ts: 'TypeScript source',
    sh: 'Shell script',
    json: 'JSON document',
    html: 'HTML document',
    css: 'CSS stylesheet',
    csv: 'CSV document',
    png: 'PNG image',
    jpg: 'JPEG image',
    jpeg: 'JPEG image',
    svg: 'SVG image',
    gif: 'GIF image',
    webp: 'WebP image',
    log: 'Application log',
  };
  return known[ext] ?? (ext ? `${ext.toUpperCase()} file` : n.content?.startsWith('data:') ? 'Binary' : 'Plain text document');
}

export const displayPath = (id: string) => posixPaths(kernelConfig().homePath).display(fs.pathOf(id));

export function homeDir() {
  return fs.resolvePath(kernelConfig().homePath)!;
}
export function xdgDir(name: 'Desktop' | 'Documents' | 'Downloads' | 'Pictures' | 'Music' | 'Videos' | 'Templates' | 'Public') {
  return fs.resolvePath(`${kernelConfig().homePath}/${name}`);
}

export async function run<T>(fn: () => T): Promise<T | undefined> {
  try {
    return fn();
  } catch (e) {
    await alertDialog('Operation failed', (e as Error).message);
    return undefined;
  }
}

export async function trashNodes(ids: string[]) {
  const nodes = ids.map(fs.getNode).filter(Boolean) as FsNode[];
  if (!nodes.length) return;
  if (nodes.every((n) => fs.isInTrash(n.id))) return deletePermanently(ids);
  let ok = 0;
  for (const n of nodes) {
    try {
      fs.trash(n.id);
      ok++;
    } catch (e) {
      await alertDialog(`Cannot move “${n.name}” to the trash`, (e as Error).message);
    }
  }
  if (ok) notify('files', ok === 1 ? `“${nodes[0].name}” moved to trash` : `${ok} files moved to trash`);
}

export async function deletePermanently(ids: string[]) {
  const nodes = ids.map(fs.getNode).filter(Boolean) as FsNode[];
  if (!nodes.length) return;
  const r = await showDialog({
    title: nodes.length === 1 ? `Permanently Delete “${nodes[0].name}”?` : `Permanently Delete ${nodes.length} Items?`,
    message: 'If you delete an item, it will be permanently lost.',
    buttons: [
      { id: 'cancel', label: 'Cancel' },
      { id: 'delete', label: 'Delete', style: 'destructive' },
    ],
  });
  if (r.id !== 'delete') return;
  for (const n of nodes) await run(() => fs.remove(n.id));
}

export async function emptyTrashConfirm() {
  const t = fs.trashDir();
  if (!t || !fs.listDir(t.id).length) return;
  const r = await showDialog({
    title: 'Empty all items from Trash?',
    message: 'All items in the Trash will be permanently deleted.',
    buttons: [
      { id: 'cancel', label: 'Cancel' },
      { id: 'empty', label: 'Empty Trash', style: 'destructive' },
    ],
  });
  if (r.id === 'empty') fs.emptyTrash();
}

export async function newFolderPrompt(dirId: string): Promise<FsNode | undefined> {
  const name = await promptDialog('New Folder', 'Folder name', fs.uniqueName(dirId, 'Untitled Folder', 'linux'), 'Create');
  if (name === null) return undefined;
  return run(() => fs.mkdir(dirId, name.trim()));
}

export function newDocument(dirId: string, name = 'Untitled Document', content = '') {
  return run(() => fs.createFile(dirId, fs.uniqueName(dirId, name, 'linux'), content));
}

export async function renamePrompt(id: string) {
  const n = fs.getNode(id);
  if (!n) return;
  const name = await promptDialog(n.kind === 'dir' ? 'Rename Folder' : 'Rename File', n.kind === 'dir' ? 'Folder name' : 'File name', n.name, 'Rename');
  if (name === null || name === n.name) return;
  await run(() => fs.rename(id, name.trim()));
}

export async function pasteInto(dirId: string) {
  return (await run(() => clipPaste(dirId))) ?? [];
}

export function setAsBackground(id: string) {
  setSetting(K.wallpaper, { type: 'image', value: id });
  notify('settings', 'Background changed');
}

export function toggleStar(ids: string[]) {
  const all = ids.every((id) => fs.getNode(id)?.meta.starred);
  for (const id of ids) fs.updateMeta(id, { starred: !all });
}

function countTree(id: string) {
  let files = 0;
  let dirs = 0;
  const walk = (x: string) =>
    fs.listDir(x).forEach((c) => {
      if (c.kind === 'dir') {
        dirs++;
        walk(c.id);
      } else files++;
    });
  walk(id);
  return { files, dirs };
}

export function showProperties(id: string) {
  const n = fs.getNode(id);
  if (!n) return;
  const row = (k: string, v: ReactNode) => (
    <div className="gn-props-row" key={k}>
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
  const kids = n.kind === 'dir' ? countTree(n.id) : null;
  void showDialog({
    title: n.name || '/',
    message: (
      <div className="gn-props">
        <div className="gn-props-head">
          <NodeIcon node={n} size={72} />
          <div>
            <b>{n.name || 'File System'}</b>
            <span>{kids ? `${kids.files + kids.dirs} items` : fmtSize(fs.sizeOf(n))}</span>
          </div>
        </div>
        <div className="gn-props-group">
          {row('Type', typeName(n))}
          {row('Parent Folder', n.parentId ? displayPath(n.parentId) : '—')}
          {row('Size', kids ? `${fmtSize(fs.sizeOf(n))} (${kids.files} files, ${kids.dirs} folders)` : `${fs.sizeOf(n).toLocaleString()} bytes`)}
        </div>
        <div className="gn-props-group">
          {row('Created', fmtFullDate(n.created))}
          {row('Modified', fmtFullDate(n.modified))}
        </div>
      </div>
    ),
    buttons: [{ id: 'ok', label: 'Close' }],
  });
}

/** Context menu for selected items. */
export function itemMenu(ids: string[], opts: { onOpen?: (id: string) => void; newWindow?: (id: string) => void } = {}): MenuItem[] {
  const nodes = ids.map(fs.getNode).filter(Boolean) as FsNode[];
  if (!nodes.length) return [];
  const first = nodes[0];
  const single = nodes.length === 1;
  const system = nodes.some((n) => n.meta.system);
  const open = (id: string) => (opts.onOpen ? opts.onOpen(id) : launchNode(id));

  if (nodes.every((n) => fs.isInTrash(n.id))) {
    return [
      { label: 'Restore From Trash', onClick: () => nodes.forEach((n) => fs.restore(n.id)) },
      { separator: true },
      { label: 'Delete Permanently…', danger: true, onClick: () => void deletePermanently(ids) },
      { separator: true },
      { label: 'Properties', disabled: !single, onClick: () => showProperties(first.id) },
    ];
  }

  const openWith: MenuItem[] =
    single && first.kind === 'file'
      ? allApps()
          .filter((a) => a.fileTypes?.length)
          .map((a) => ({ label: a.name, icon: a.icon(16), onClick: () => openWindow(a.id, { nodeId: first.id }) }))
      : [];
  const starred = nodes.every((n) => n.meta.starred);

  return [
    { label: 'Open', shortcut: 'Return', onClick: () => nodes.forEach((n) => open(n.id)) },
    ...(single && first.kind === 'dir'
      ? [
          { label: 'Open in New Window', onClick: () => (opts.newWindow ? opts.newWindow(first.id) : openWindow('files', { nodeId: first.id })) },
          { label: 'Open in Terminal', onClick: () => openWindow('terminal', { cwd: fs.pathOf(first.id) }) },
        ]
      : []),
    ...(openWith.length ? [{ label: 'Open With…', submenu: openWith }] : []),
    { separator: true },
    { label: 'Cut', shortcut: 'Ctrl+X', disabled: system, onClick: () => clipCut(ids) },
    { label: 'Copy', shortcut: 'Ctrl+C', onClick: () => clipCopy(ids) },
    ...(single && first.kind === 'dir' && useFileClipboard.getState().mode
      ? [{ label: 'Paste Into Folder', onClick: () => void pasteInto(first.id) }]
      : []),
    { separator: true },
    { label: 'Rename…', shortcut: 'F2', disabled: !single || system, onClick: () => void renamePrompt(first.id) },
    { label: 'Copy Location', onClick: () => void navigator.clipboard?.writeText(nodes.map((n) => fs.pathOf(n.id)).join('\n')) },
    { label: starred ? 'Unstar' : 'Star', onClick: () => toggleStar(ids) },
    ...(single && isImageName(first.name) ? [{ label: 'Set as Background…', onClick: () => setAsBackground(first.id) }] : []),
    { separator: true },
    { label: 'Move to Trash', shortcut: 'Delete', disabled: system, onClick: () => void trashNodes(ids) },
    { separator: true },
    { label: 'Properties', shortcut: 'Alt+Return', disabled: !single, onClick: () => showProperties(first.id) },
  ];
}

/** Background (empty area) context menu for a folder. */
export function folderMenu(dirId: string, opts: { onCreated?: (id: string) => void; selectAll?: () => void; extra?: MenuItem[] } = {}): MenuItem[] {
  const canPaste = useFileClipboard.getState().mode !== null;
  const templates = xdgDir('Templates');
  const tpl = templates ? fs.listDir(templates.id).filter((n) => n.kind === 'file') : [];
  const inTrash = fs.trashDir()?.id === dirId;
  if (inTrash) return [{ label: 'Empty Trash…', danger: true, onClick: () => void emptyTrashConfirm() }];
  return [
    {
      label: 'New Folder…',
      icon: <Sym name="folder-new" />,
      shortcut: 'Shift+Ctrl+N',
      onClick: () => void newFolderPrompt(dirId).then((n) => n && opts.onCreated?.(n.id)),
    },
    {
      label: 'New Document',
      icon: <Sym name="doc-new" />,
      submenu: [
        { label: 'Empty Document', onClick: () => void newDocument(dirId).then((n) => n && opts.onCreated?.(n.id)) },
        { label: 'Text File (.txt)', onClick: () => void newDocument(dirId, 'Untitled Document.txt').then((n) => n && opts.onCreated?.(n.id)) },
        ...(tpl.length ? [{ separator: true }] : []),
        ...tpl.map((t) => ({ label: t.name, onClick: () => void newDocument(dirId, t.name, t.content ?? '').then((n) => n && opts.onCreated?.(n.id)) })),
      ],
    },
    { separator: true },
    { label: 'Paste', icon: <Sym name="paste" />, shortcut: 'Ctrl+V', disabled: !canPaste, onClick: () => void pasteInto(dirId) },
    ...(opts.selectAll ? [{ label: 'Select All', icon: <Sym name="select-all" />, shortcut: 'Ctrl+A', onClick: opts.selectAll }] : []),
    { separator: true },
    { label: 'Open in Terminal', icon: <Sym name="terminal" />, onClick: () => openWindow('terminal', { cwd: fs.pathOf(dirId) }) },
    ...(opts.extra ?? []),
    { label: 'Properties', icon: <Sym name="info" />, onClick: () => showProperties(dirId) },
  ];
}
