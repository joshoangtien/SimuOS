import type { ReactNode } from 'react';
import * as fs from '../../kernel/vfs';
import { allApps, kernelConfig } from '../../kernel/apps';
import { openWindow } from '../../kernel/windows';
import { launchNode } from '../../kernel/runtime';
import { clipCopy, clipCut, clipPaste, useFileClipboard } from '../../kernel/clipboard';
import { setSetting } from '../../kernel/settings';
import { notify } from '../../kernel/notifications';
import type { FsNode } from '../../kernel/types';
import { alertDialog, showDialog, type MenuItem, type QuickAction } from './ui';
import { Glyph, isImageName } from './icons';
import { winPaths } from './paths';

export const DND_TYPE = 'application/x-simuos-nodes';

export function fmtSize(b: number) {
  if (b < 1024) return `${b} bytes`;
  if (b < 1024 * 1024) return `${Math.ceil(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export function fmtDate(t: number) {
  return new Date(t).toLocaleString('en-US', {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).replace(',', '');
}

export function typeName(n: FsNode) {
  if (n.kind === 'dir') return 'File folder';
  const ext = fs.extOf(n.name);
  const known: Record<string, string> = {
    txt: 'Text Document',
    md: 'Markdown File',
    png: 'PNG File',
    jpg: 'JPEG File',
    jpeg: 'JPEG File',
    svg: 'SVG Image',
    gif: 'GIF File',
    webp: 'WEBP File',
    html: 'HTML Document',
    js: 'JavaScript File',
    json: 'JSON File',
    css: 'CSS File',
    log: 'Log File',
    ini: 'Configuration settings',
  };
  return known[ext] ?? (ext ? `${ext.toUpperCase()} File` : 'File');
}

export async function run<T>(fn: () => T): Promise<T | undefined> {
  try {
    return fn();
  } catch (e) {
    await alertDialog('Error', (e as Error).message);
    return undefined;
  }
}

export async function deleteNodes(ids: string[], permanent = false) {
  if (!ids.length) return;
  const inTrash = ids.every((id) => fs.isInTrash(id));
  if (permanent || inTrash) {
    const n = fs.getNode(ids[0]);
    const msg =
      ids.length === 1
        ? `Are you sure you want to permanently delete "${n?.name}"?`
        : `Are you sure you want to permanently delete these ${ids.length} items?`;
    const r = await showDialog({
      title: 'Delete',
      message: msg,
      icon: 'warning',
      buttons: [
        { id: 'yes', label: 'Yes', primary: true },
        { id: 'no', label: 'No' },
      ],
    });
    if (r !== 'yes') return;
    for (const id of ids) await run(() => fs.remove(id));
    return;
  }
  for (const id of ids) await run(() => fs.trash(id));
}

export function newFolder(dirId: string) {
  return fs.mkdir(dirId, fs.uniqueName(dirId, 'New folder'));
}

export function newTextFile(dirId: string) {
  return fs.createFile(dirId, fs.uniqueName(dirId, 'New Text Document.txt'), '');
}

export async function pasteInto(dirId: string) {
  return (await run(() => clipPaste(dirId))) ?? [];
}

export function setAsWallpaper(id: string) {
  setSetting('win.wallpaper', { type: 'image', value: id });
  notify('settings', 'Background updated', 'Your desktop background has been changed.');
}

export function showProperties(id: string) {
  const n = fs.getNode(id);
  if (!n) return;
  const row = (k: string, v: ReactNode) => (
    <div className="w11-props-row">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
  const kids = n.kind === 'dir' ? countTree(n.id) : null;
  const size = fs.sizeOf(n);
  void showDialog({
    title: `${n.name || 'Local Disk (C:)'} Properties`,
    message: (
      <div className="w11-props">
        {row('Name:', n.name || 'Local Disk (C:)')}
        {row('Type:', typeName(n))}
        {row('Location:', n.parentId ? winPaths.display(fs.pathOf(n.parentId)) : '—')}
        {row('Size:', `${fmtSize(size)} (${size.toLocaleString()} bytes)`)}
        {kids && row('Contains:', `${kids.files} Files, ${kids.dirs} Folders`)}
        {row('Created:', fmtDate(n.created))}
        {row('Modified:', fmtDate(n.modified))}
      </div>
    ),
    buttons: [{ id: 'ok', label: 'OK', primary: true }],
  });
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

/** Context menu for one or more selected nodes. */
export function itemMenu(
  ids: string[],
  opts: { onRename?: (id: string) => void; onOpen?: (id: string) => void; extra?: MenuItem[] } = {},
): { items: MenuItem[]; quick: QuickAction[] } {
  const nodes = ids.map((i) => fs.getNode(i)).filter(Boolean) as FsNode[];
  const first = nodes[0];
  const single = nodes.length === 1;
  const inTrash = nodes.every((n) => fs.isInTrash(n.id));
  const system = nodes.some((n) => n.meta.system);
  const open = (id: string) => (opts.onOpen ? opts.onOpen(id) : launchNode(id));

  if (inTrash) {
    return {
      quick: [],
      items: [
        { label: 'Restore', icon: <Glyph name="restoreItem" />, onClick: () => nodes.forEach((n) => fs.restore(n.id)) },
        { separator: true },
        { label: 'Delete permanently', icon: <Glyph name="delete" />, onClick: () => void deleteNodes(ids, true) },
        { separator: true },
        { label: 'Properties', icon: <Glyph name="props" />, disabled: !single, onClick: () => showProperties(first.id) },
      ],
    };
  }

  const openWith: MenuItem[] =
    single && first.kind === 'file'
      ? allApps()
          .filter((a) => a.fileTypes?.length)
          .map((a) => ({ label: a.name, icon: a.icon(16), onClick: () => openWindow(a.id, { nodeId: first.id }) }))
      : [];

  const items: MenuItem[] = [
    { label: 'Open', icon: <Glyph name="open" />, shortcut: 'Enter', onClick: () => nodes.forEach((n) => open(n.id)) },
    ...(openWith.length ? [{ label: 'Open with', icon: <Glyph name="apps" />, submenu: openWith }] : []),
    ...(single && first.kind === 'dir'
      ? [
          { label: 'Open in new window', icon: <Glyph name="open" />, onClick: () => openWindow('explorer', { nodeId: first.id }) },
          { label: 'Open in Terminal', icon: <Glyph name="terminal" />, onClick: () => openWindow('terminal', { cwd: fs.pathOf(first.id) }) },
        ]
      : []),
    ...(single && isImageName(first.name)
      ? [{ label: 'Set as desktop background', icon: <Glyph name="wallpaper" />, onClick: () => setAsWallpaper(first.id) }]
      : []),
    ...(nodes.every((n) => n.kind === 'file')
      ? [
          nodes.every((n) => n.meta.favorite)
            ? { label: 'Remove from Favorites', icon: <Glyph name="starOff" />, onClick: () => nodes.forEach((n) => fs.updateMeta(n.id, { favorite: false })) }
            : { label: 'Add to Favorites', icon: <Glyph name="star" />, onClick: () => nodes.forEach((n) => fs.updateMeta(n.id, { favorite: true })) },
        ]
      : []),
    { separator: true },
    {
      label: 'Copy as path',
      icon: <Glyph name="copy" />,
      onClick: () => navigator.clipboard?.writeText(nodes.map((n) => `"${winPaths.display(fs.pathOf(n.id))}"`).join('\n')),
    },
    ...(opts.extra ?? []),
    { label: 'Properties', icon: <Glyph name="props" />, shortcut: 'Alt+Enter', disabled: !single, onClick: () => showProperties(first.id) },
  ];

  const quick: QuickAction[] = [
    { icon: <Glyph name="cut" />, label: 'Cut', disabled: system, onClick: () => clipCut(ids) },
    { icon: <Glyph name="copy" />, label: 'Copy', onClick: () => clipCopy(ids) },
    { icon: <Glyph name="rename" />, label: 'Rename', disabled: !single || system, onClick: () => opts.onRename?.(first.id) },
    { icon: <Glyph name="delete" />, label: 'Delete', disabled: system, onClick: () => void deleteNodes(ids) },
  ];
  return { items, quick };
}

/** Background ("empty space") context menu for a folder. */
export function folderMenu(
  dirId: string,
  opts: { onCreated?: (id: string) => void; view?: MenuItem[]; sort?: MenuItem[]; extra?: MenuItem[] } = {},
): MenuItem[] {
  const canPaste = useFileClipboard.getState().mode !== null;
  return [
    ...(opts.view ? [{ label: 'View', icon: <Glyph name="view" />, submenu: opts.view }] : []),
    ...(opts.sort ? [{ label: 'Sort by', icon: <Glyph name="sort" />, submenu: opts.sort }] : []),
    ...(opts.view || opts.sort ? [{ separator: true }] : []),
    {
      label: 'Paste',
      icon: <Glyph name="paste" />,
      shortcut: 'Ctrl+V',
      disabled: !canPaste,
      onClick: () => void pasteInto(dirId),
    },
    {
      label: 'New',
      icon: <Glyph name="plus" />,
      submenu: [
        {
          label: 'Folder',
          icon: <Glyph name="newFolder" />,
          onClick: () => void run(() => opts.onCreated?.(newFolder(dirId).id)),
        },
        { separator: true },
        {
          label: 'Text Document',
          icon: <Glyph name="newFile" />,
          onClick: () => void run(() => opts.onCreated?.(newTextFile(dirId).id)),
        },
      ],
    },
    { separator: true },
    { label: 'Open in Terminal', icon: <Glyph name="terminal" />, onClick: () => openWindow('terminal', { cwd: fs.pathOf(dirId) }) },
    ...(opts.extra ?? []),
    { label: 'Properties', icon: <Glyph name="props" />, onClick: () => showProperties(dirId) },
  ];
}

export function homeDir() {
  return fs.resolvePath(kernelConfig().homePath)!;
}

export function specialDir(name: 'Desktop' | 'Documents' | 'Downloads' | 'Pictures' | 'Music' | 'Videos') {
  return fs.resolvePath(`${kernelConfig().homePath}/${name}`);
}
