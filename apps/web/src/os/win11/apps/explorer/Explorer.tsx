import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as fs from '../../../../kernel/vfs';
import type { AppProps, FsNode } from '../../../../kernel/types';
import { kernelConfig } from '../../../../kernel/apps';
import { closeWindow, setWindowArgs, setWindowTitle, openWindow } from '../../../../kernel/windows';
import { launchNode } from '../../../../kernel/runtime';
import { clipCopy, clipCut, useFileClipboard } from '../../../../kernel/clipboard';
import { notify } from '../../../../kernel/notifications';
import { useSyncStatus } from '../../../../kernel/sync';
import { useSetting } from '../../../../kernel/settings';
import { AppIcons, FolderIcon, Glyph, SpecialFolderIcons, fileIconFor, isImageName } from '../../icons';
import { alertDialog, openMenu, type MenuItem } from '../../ui';
import { winPaths } from '../../paths';
import { deleteNodes, folderMenu, fmtSize, itemMenu, newFolder, newTextFile, pasteInto, run, setAsWallpaper, showProperties } from '../../fileops';
import { nodeIcon } from '../../shell/Desktop';
import { useTitlebarSlot } from '../../shell/titlebarSlot';
import NavPane, { QUICK, VIRTUAL_LOCS, type Loc } from './NavPane';
import FileView, { type SortKey, type ViewMode } from './FileView';
import HomeView, { useRecentFiles, type HomeTab } from './HomeView';
import { DetailsPane, GalleryView, NetworkView, useGalleryItems } from './ExtraViews';
import { NavIcons } from './navIcons';
import './explorer.css';

const QUOTA = 64 * 1024 * 1024;
const isVirtual = (l: Loc) => VIRTUAL_LOCS.includes(l);

function locName(loc: Loc) {
  if (loc === 'home') return 'Home';
  if (loc === 'gallery') return 'Gallery';
  if (loc === 'thispc') return 'This PC';
  if (loc === 'network') return 'Network';
  const n = fs.getNode(loc);
  if (!n) return 'Home';
  if (fs.trashDir()?.id === loc) return 'Recycle Bin';
  return n.name || 'Local Disk (C:)';
}

function locIcon(loc: Loc, size = 16) {
  if (NavIcons[loc]) return NavIcons[loc](size);
  if (loc === fs.ROOT_ID) return NavIcons.drive(size);
  const n = fs.getNode(loc);
  if (!n) return NavIcons.home(size);
  if (fs.trashDir()?.id === loc) return fs.listDir(loc).length ? AppIcons.recycleFull(size) : AppIcons.recycle(size);
  const sp = n.meta.special as string | undefined;
  return sp && NavIcons[sp] ? NavIcons[sp](size) : nodeIcon(n, size);
}

/** Breadcrumb segments for a location. */
function crumbs(loc: Loc): { loc: Loc; name: string }[] {
  if (isVirtual(loc)) return [{ loc, name: locName(loc) }];
  if (fs.trashDir()?.id === loc) return [{ loc, name: 'Recycle Bin' }];
  const out: { loc: Loc; name: string }[] = [];
  const home = fs.resolvePath(kernelConfig().homePath);
  let n = fs.getNode(loc);
  // Special folders under the user profile show as top-level, like Windows.
  while (n) {
    if (n.meta.special && n.parentId === home?.id) {
      out.unshift({ loc: n.id, name: n.name });
      return out;
    }
    out.unshift({ loc: n.id, name: n.name || 'Local Disk (C:)' });
    n = fs.getNode(n.parentId);
  }
  out.unshift({ loc: 'thispc', name: 'This PC' });
  return out;
}

function parseAddress(text: string): Loc | null {
  const t = text.trim();
  const low = t.toLowerCase();
  if (!t || low === 'home' || low === 'quick access') return 'home';
  if (low === 'gallery') return 'gallery';
  if (low === 'network') return 'network';
  if (low === 'this pc' || low === 'computer') return 'thispc';
  if (low === 'recycle bin' || low === 'shell:recyclebinfolder') return fs.trashDir()?.id ?? null;
  const q = QUICK.find((x) => x.toLowerCase() === low);
  if (q) return fs.resolvePath(`${kernelConfig().homePath}/${q}`)?.id ?? null;
  const n = fs.resolvePath(winPaths.toPosix(t, '/'));
  return n?.kind === 'dir' ? n.id : null;
}

type Kind = 'folders' | 'documents' | 'pictures' | 'music' | 'videos' | 'code';
const KIND_EXT: Record<Exclude<Kind, 'folders'>, string[]> = {
  documents: ['txt', 'md', 'log', 'csv', 'rtf', 'pdf', 'doc', 'docx'],
  pictures: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'],
  music: ['mp3', 'wav', 'ogg', 'flac', 'm4a'],
  videos: ['mp4', 'webm', 'mov', 'mkv', 'avi'],
  code: ['js', 'ts', 'json', 'css', 'html', 'xml', 'py', 'java', 'c', 'cpp', 'cs', 'sh', 'ps1', 'bat', 'ini', 'yml', 'yaml'],
};
const kindOf = (n: FsNode): Kind | 'other' => {
  if (n.kind === 'dir') return 'folders';
  const ext = fs.extOf(n.name);
  return (Object.keys(KIND_EXT) as (keyof typeof KIND_EXT)[]).find((k) => KIND_EXT[k].includes(ext)) ?? 'other';
};

const dropdown = (e: React.MouseEvent, items: MenuItem[]) => {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  openMenu({ clientX: r.left, clientY: r.bottom + 4 }, items);
};

// =====================================================================
// Window: tabs in the title bar, one ExplorerTab per tab (kept mounted).
// =====================================================================
let tabSeq = 0;
const newTabId = () => `t${++tabSeq}`;

export default function Explorer({ win, args }: AppProps) {
  const slot = useTitlebarSlot();
  const [state, setState] = useState(() => {
    const saved = Array.isArray(args.tabs) ? (args.tabs as Loc[]).filter((l) => isVirtual(l) || fs.getNode(l)) : [];
    const first: Loc = (args.nodeId && fs.getNode(args.nodeId)?.kind === 'dir' ? args.nodeId : (args.loc as Loc)) ?? 'home';
    const locs = saved.length ? saved : [first];
    const list = locs.map((loc) => ({ id: newTabId(), loc }));
    const ai = Math.min(Math.max(0, Number(args.activeTab) || 0), list.length - 1);
    return { list, active: list[saved.length ? ai : 0].id };
  });
  const navs = useRef<Record<string, (l: Loc) => void>>({});
  fs.useVfs((s) => s.rev);

  const active = state.list.find((t) => t.id === state.active) ?? state.list[0];

  useEffect(() => {
    setWindowTitle(win.id, `${locName(active.loc)} - File Explorer`);
    setWindowArgs(win.id, { loc: active.loc, tabs: state.list.map((t) => t.loc), activeTab: state.list.indexOf(active) });
  }, [active.loc, state, win.id]);

  // Single-instance re-launch with a folder: open it in the current tab.
  useEffect(() => {
    if (args.nodeId && fs.getNode(args.nodeId)?.kind === 'dir') navs.current[state.active]?.(args.nodeId);
    // eslint-disable-next-line
  }, [args._ts]);

  const addTab = (loc: Loc = 'home') => {
    const t = { id: newTabId(), loc };
    setState((s) => {
      const i = s.list.findIndex((x) => x.id === s.active);
      const list = [...s.list];
      list.splice(i + 1, 0, t);
      return { list, active: t.id };
    });
  };
  const closeTab = (id: string) => {
    if (state.list.length === 1) return void closeWindow(win.id);
    setState((s) => {
      const i = s.list.findIndex((x) => x.id === id);
      const list = s.list.filter((x) => x.id !== id);
      return { list, active: s.active === id ? list[Math.min(i, list.length - 1)].id : s.active };
    });
  };
  const cycle = (d: number) =>
    setState((s) => {
      const i = s.list.findIndex((x) => x.id === s.active);
      return { ...s, active: s.list[(i + d + s.list.length) % s.list.length].id };
    });

  const onKeyDown = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === 't') (e.preventDefault(), addTab());
    else if (e.ctrlKey && k === 'w') (e.preventDefault(), closeTab(state.active));
    else if (e.ctrlKey && e.key === 'Tab') (e.preventDefault(), cycle(e.shiftKey ? -1 : 1));
  };

  const strip = (
    <div className="xp-tabs" data-nodrag-area>
      {state.list.map((t) => (
        <div
          key={t.id}
          data-nodrag
          className={`xp-tab ${t.id === state.active ? 'on' : ''}`}
          title={locName(t.loc)}
          onPointerDown={(e) => e.button === 0 && setState((s) => ({ ...s, active: t.id }))}
          onAuxClick={(e) => e.button === 1 && closeTab(t.id)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openMenu(e, [
              { label: 'New tab', icon: <Glyph name="newTab" />, shortcut: 'Ctrl+T', onClick: () => addTab() },
              { label: 'Duplicate tab', onClick: () => addTab(t.loc) },
              { label: 'Open in new window', icon: <Glyph name="open" />, onClick: () => openWindow('explorer', { loc: t.loc, _new: Date.now() }) },
              { separator: true },
              { label: 'Close tab', icon: <Glyph name="close" />, shortcut: 'Ctrl+W', onClick: () => closeTab(t.id) },
              {
                label: 'Close other tabs',
                disabled: state.list.length < 2,
                onClick: () => setState({ list: [t], active: t.id }),
              },
            ]);
          }}
        >
          <span className="xp-tab-icon">{locIcon(t.loc)}</span>
          <span className="xp-tab-title">{locName(t.loc)}</span>
          <button className="xp-tab-x" title="Close tab" onClick={(e) => (e.stopPropagation(), closeTab(t.id))}>
            <Glyph name="close" size={12} />
          </button>
        </div>
      ))}
      <button className="xp-tab-add" data-nodrag title="Add new tab (Ctrl+T)" onClick={() => addTab()}>
        <Glyph name="newTab" size={13} />
      </button>
    </div>
  );

  return (
    <div className="xp-host" onKeyDown={onKeyDown}>
      {slot && createPortal(strip, slot)}
      {state.list.map((t) => (
        <ExplorerTab
          key={t.id}
          hidden={t.id !== state.active}
          initial={t.loc}
          registerNav={(fn) => (navs.current[t.id] = fn)}
          onLoc={(loc) => setState((s) => ({ ...s, list: s.list.map((x) => (x.id === t.id ? { ...x, loc } : x)) }))}
          onNewTab={addTab}
        />
      ))}
    </div>
  );
}

// =====================================================================
// One tab: address bar, command bar, nav pane, content, status bar.
// =====================================================================
function ExplorerTab({
  hidden,
  initial,
  onLoc,
  registerNav,
  onNewTab,
}: {
  hidden: boolean;
  initial: Loc;
  onLoc: (l: Loc) => void;
  registerNav: (fn: (l: Loc) => void) => void;
  onNewTab: (l: Loc) => void;
}) {
  const [hist, setHist] = useState<{ stack: Loc[]; i: number }>({ stack: [initial], i: 0 });
  const loc = hist.stack[hist.i];
  const [selected, setSelected] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [editAddr, setEditAddr] = useState<string | null>(null);
  const [view, setView] = useSetting<ViewMode>('explorer.view', 'medium');
  const [showNav, setShowNav] = useSetting('explorer.navPane', true);
  const [showDetails, setShowDetails] = useSetting('explorer.detailsPane', false);
  const [showExt, setShowExt] = useSetting('explorer.showExt', false);
  const [showHidden, setShowHidden] = useSetting('explorer.showHidden', false);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: 'name', asc: true });
  const [filter, setFilter] = useState<Kind | null>(null);
  const [homeTab, setHomeTab] = useState<HomeTab>('recent');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const clipMode = useFileClipboard((s) => s.mode);
  fs.useVfs((s) => s.rev);

  const node = isVirtual(loc) ? undefined : fs.getNode(loc);
  const trash = fs.trashDir();
  const isTrash = !!trash && loc === trash.id;
  const isFolder = !!node && node.kind === 'dir';
  const recentAll = useRecentFiles(60);
  const gallery = useGalleryItems();

  // Navigating to a folder that was deleted: fall back to Home.
  useEffect(() => {
    if (!isVirtual(loc) && (!node || (fs.isInTrash(loc) && !isTrash))) navigate('home', true);
  });

  const navigate = (l: Loc, replace = false) => {
    setSelected([]);
    setRenaming(null);
    setQuery('');
    setEditAddr(null);
    setFilter(null);
    setHist((h) => {
      if (replace) {
        const stack = [...h.stack];
        stack[h.i] = l;
        return { stack, i: h.i };
      }
      if (h.stack[h.i] === l) return h;
      return { stack: [...h.stack.slice(0, h.i + 1), l], i: h.i + 1 };
    });
  };
  registerNav(navigate);
  useEffect(() => onLoc(loc), [loc]); // eslint-disable-line

  const back = () => hist.i > 0 && (setSelected([]), setHist({ ...hist, i: hist.i - 1 }));
  const fwd = () => hist.i < hist.stack.length - 1 && (setSelected([]), setHist({ ...hist, i: hist.i + 1 }));
  const up = () => {
    if (node?.parentId) navigate(node.parentId);
    else if (node) navigate('thispc');
  };

  const applyFilter = (list: FsNode[]) => (filter ? list.filter((n) => kindOf(n) === filter) : list);

  /** Items of the current view (folder contents, Home list or Gallery). */
  const items: FsNode[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (loc === 'home') {
      const base = homeTab === 'recent' ? recentAll : homeTab === 'favorites' ? recentAll.filter((n) => n.meta.favorite) : [];
      return applyFilter(q ? base.filter((n) => n.name.toLowerCase().includes(q)) : base);
    }
    if (loc === 'gallery') return q ? gallery.filter((n) => n.name.toLowerCase().includes(q)) : gallery;
    if (!isFolder) return [];
    if (q) return applyFilter(fs.search(loc, q, 500));
    return applyFilter(fs.listDir(loc).filter((n) => showHidden || !n.meta.hidden));
    // eslint-disable-next-line
  }, [loc, query, isFolder, fs.useVfs.getState().rev, homeTab, recentAll, gallery, filter, showHidden]);

  const open = (n: FsNode) => {
    if (isTrash) return showProperties(n.id);
    if (n.kind === 'dir') navigate(n.id);
    else launchNode(n.id);
  };
  const locate = (n: FsNode) => {
    navigate(n.parentId!);
    setTimeout(() => setSelected([n.id]));
  };

  const create = (kind: 'folder' | 'text') => {
    if (!isFolder) return;
    void run(() => {
      const n = kind === 'folder' ? newFolder(loc) : newTextFile(loc);
      setSelected([n.id]);
      setRenaming(n.id);
    });
  };

  const selNodes = selected.map((id) => fs.getNode(id)).filter(Boolean) as FsNode[];
  const single = selNodes.length === 1 ? selNodes[0] : undefined;
  const imgSel = !!single && single.kind === 'file' && isImageName(single.name);
  const canEdit = isFolder && !isTrash;
  const sysSelected = selNodes.some((n) => n.meta.system);

  const rotate = (deg: number) =>
    selNodes.filter((n) => isImageName(n.name)).forEach((n) => fs.updateMeta(n.id, { rotation: ((((n.meta.rotation as number) || 0) + deg) % 360 + 360) % 360 }));

  const share = () => {
    if (!selNodes.length) return;
    void navigator.clipboard?.writeText(selNodes.map((n) => winPaths.display(fs.pathOf(n.id))).join('\n'));
    notify('explorer', 'Share', `Nearby sharing isn't available. The path of ${selNodes.length === 1 ? `"${selNodes[0].name}"` : `${selNodes.length} items`} was copied to the clipboard.`);
  };

  const viewMenu: MenuItem[] = [
    ...(
      [
        ['xl', 'Extra large icons', 'largeIcons'],
        ['large', 'Large icons', 'largeIcons'],
        ['medium', 'Medium icons', 'mediumIcons'],
        ['small', 'Small icons', 'smallIcons'],
        ['list', 'List', 'list'],
        ['details', 'Details', 'details'],
        ['tiles', 'Tiles', 'view'],
      ] as [ViewMode, string, string][]
    ).map(([k, l, icon], i) => ({
      label: l,
      icon: <Glyph name={icon} />,
      shortcut: `Ctrl+Shift+${i + 1}`,
      checked: view === k,
      radio: true,
      onClick: () => setView(k),
    })),
    { separator: true },
    {
      label: 'Show',
      icon: <Glyph name="view" />,
      submenu: [
        { label: 'Navigation pane', checked: showNav, onClick: () => setShowNav(!showNav) },
        { label: 'Details pane', shortcut: 'Alt+Shift+P', checked: showDetails, onClick: () => setShowDetails(!showDetails) },
        { separator: true },
        { label: 'File name extensions', checked: showExt, onClick: () => setShowExt(!showExt) },
        { label: 'Hidden items', checked: showHidden, onClick: () => setShowHidden(!showHidden) },
      ],
    },
  ];

  const sortMenu: MenuItem[] = [
    ...(
      [
        ['name', 'Name'],
        ['modified', 'Date modified'],
        ['type', 'Type'],
        ['size', 'Size'],
      ] as [SortKey, string][]
    ).map(([k, l]) => ({ label: l, checked: sort.key === k, radio: true, onClick: () => setSort({ ...sort, key: k }) })),
    { separator: true },
    { label: 'Ascending', checked: sort.asc, radio: true, onClick: () => setSort({ ...sort, asc: true }) },
    { label: 'Descending', checked: !sort.asc, radio: true, onClick: () => setSort({ ...sort, asc: false }) },
  ];

  const filterMenu: MenuItem[] = [
    ...(
      [
        ['folders', 'Folders', 'newFolder'],
        ['documents', 'Documents', 'documents'],
        ['pictures', 'Pictures', 'image'],
        ['music', 'Music', 'music'],
        ['videos', 'Videos', 'videos'],
        ['code', 'Code', 'terminal'],
      ] as [Kind, string, string][]
    ).map(([k, l, icon]) => ({ label: l, icon: <Glyph name={icon} />, checked: filter === k, onClick: () => setFilter(filter === k ? null : k) })),
    { separator: true },
    { label: 'Clear filter', icon: <Glyph name="close" />, disabled: !filter, onClick: () => setFilter(null) },
  ];

  const onKey = (e: React.KeyboardEvent) => {
    if (renaming || (e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.key === 'Delete' && selected.length && !sysSelected) void deleteNodes(selected, e.shiftKey);
    else if (e.key === 'F2' && single && !isTrash && !isVirtual(loc)) setRenaming(single.id);
    else if (e.key === 'Enter' && selected.length) selNodes.forEach(open);
    else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowLeft')) back();
    else if (e.altKey && e.key === 'ArrowRight') fwd();
    else if (e.altKey && e.key === 'ArrowUp') up();
    else if (e.altKey && e.shiftKey && k === 'p') (e.preventDefault(), setShowDetails(!showDetails));
    else if (e.key === 'F5') e.preventDefault();
    else if (e.ctrlKey && e.shiftKey && /^Digit[1-7]$/.test(e.code)) {
      e.preventDefault();
      setView((['xl', 'large', 'medium', 'small', 'list', 'details', 'tiles'] as ViewMode[])[Number(e.code.slice(5)) - 1]);
    } else if (e.ctrlKey && e.shiftKey && k === 'n') (e.preventDefault(), create('folder'));
    else if (e.ctrlKey && k === 'a') (e.preventDefault(), setSelected(items.map((n) => n.id)));
    else if (e.ctrlKey && k === 'c' && selected.length) clipCopy(selected);
    else if (e.ctrlKey && k === 'x' && selected.length && !sysSelected) clipCut(selected);
    else if (e.ctrlKey && k === 'v' && canEdit) void pasteInto(loc).then((ids) => setSelected(ids));
    else if (e.ctrlKey && (k === 'f' || k === 'e')) (e.preventDefault(), searchRef.current?.focus());
    else if ((e.ctrlKey && k === 'l') || (e.altKey && k === 'd')) (e.preventDefault(), setEditAddr(addressText()));
    else if (e.altKey && e.key === 'Enter' && single) showProperties(single.id);
    else if (!e.ctrlKey && !e.altKey && e.key.length === 1) {
      const hit = items.filter((n) => n.name.toLowerCase().startsWith(k)).sort((a, b) => a.name.localeCompare(b.name))[0];
      if (hit) setSelected([hit.id]);
    }
  };

  const addressText = () => (isFolder ? (isTrash ? 'Recycle Bin' : winPaths.display(fs.pathOf(loc))) : locName(loc));

  const selSize = selNodes.reduce((a, n) => a + (n.kind === 'file' ? fs.sizeOf(n) : 0), 0);

  const itemCtx = (e: React.MouseEvent, ids: string[]) => {
    const first = fs.getNode(ids[0]);
    const extra: MenuItem[] =
      ids.length === 1 && first?.kind === 'dir' && !isTrash ? [{ label: 'Open in new tab', icon: <Glyph name="newTab" />, onClick: () => onNewTab(first.id) }] : [];
    if (loc === 'home' || loc === 'gallery')
      extra.push({ label: 'Open file location', icon: <Glyph name="folderOpen" />, onClick: () => first && locate(first) });
    const { items: mi, quick } = itemMenu(ids, { onRename: isVirtual(loc) ? undefined : setRenaming, onOpen: (id) => open(fs.getNode(id)!), extra });
    openMenu(e, mi, isTrash ? undefined : quick);
  };

  const cmd = (title: string, icon: string, onClick: () => void, disabled = false) => (
    <button className="xp-cmd icon" title={title} disabled={disabled} onClick={onClick}>
      <Glyph name={icon} size={16} />
    </button>
  );

  return (
    <div className="xp" ref={rootRef} tabIndex={-1} onKeyDown={onKey} hidden={hidden}>
      {/* ---------- address row ---------- */}
      <div className="xp-addr-row">
        <button className="xp-nav" onClick={back} disabled={hist.i === 0} title="Back (Alt+Left Arrow)">
          <Glyph name="back" />
        </button>
        <button className="xp-nav" onClick={fwd} disabled={hist.i >= hist.stack.length - 1} title="Forward (Alt+Right Arrow)">
          <Glyph name="forward" />
        </button>
        <button className="xp-nav" onClick={up} disabled={!node} title="Up to parent folder (Alt+Up Arrow)">
          <Glyph name="up" />
        </button>
        <button className="xp-nav" onClick={() => setSelected([])} title="Refresh (F5)">
          <Glyph name="refresh" />
        </button>
        <div className="xp-addr" onClick={() => editAddr === null && setEditAddr(addressText())}>
          {editAddr !== null ? (
            <input
              autoFocus
              value={editAddr}
              onChange={(e) => setEditAddr(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => setEditAddr(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const target = parseAddress(editAddr);
                  if (target) navigate(target);
                  else {
                    const f = fs.resolvePath(winPaths.toPosix(editAddr, '/'));
                    if (f?.kind === 'file') launchNode(f.id);
                    else void alertDialog('File Explorer', `Windows can't find '${editAddr}'. Check the spelling and try again.`);
                  }
                  setEditAddr(null);
                }
                if (e.key === 'Escape') setEditAddr(null);
              }}
            />
          ) : (
            <>
              <span className="xp-addr-icon">{locIcon(loc)}</span>
              <button
                className="xp-crumb-chev first"
                title="Locations"
                onClick={(e) => {
                  e.stopPropagation();
                  const home = kernelConfig().homePath;
                  dropdown(e, [
                    { label: 'Home', icon: NavIcons.home(), onClick: () => navigate('home') },
                    { label: 'Gallery', icon: NavIcons.gallery(), onClick: () => navigate('gallery') },
                    { separator: true },
                    ...QUICK.map((q) => ({ label: q, icon: NavIcons[q.toLowerCase()](), onClick: () => { const n = fs.resolvePath(`${home}/${q}`); if (n) navigate(n.id); } })),
                    { separator: true },
                    { label: 'This PC', icon: NavIcons.thispc(), onClick: () => navigate('thispc') },
                    { label: 'Network', icon: NavIcons.network(), onClick: () => navigate('network') },
                  ]);
                }}
              >
                <Glyph name="chevronRight" size={12} />
              </button>
              {crumbs(loc).map((c, i, arr) => {
                const kids = c.loc === 'thispc' ? [fs.getNode(fs.ROOT_ID)!] : isVirtual(c.loc) ? [] : fs.listDir(c.loc).filter((n) => n.kind === 'dir' && !n.meta.hidden);
                // Like Windows, the last segment only gets a chevron when it has subfolders.
                const chev = i < arr.length - 1 || kids.length > 0;
                return (
                  <span key={c.loc} className="xp-crumb-wrap">
                    <button
                      className="xp-crumb"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(c.loc);
                      }}
                    >
                      {c.name}
                    </button>
                    {chev && (
                      <button
                        className="xp-crumb-chev"
                        title="Subfolders"
                        onClick={(e) => {
                          e.stopPropagation();
                          dropdown(
                            e,
                            kids.length
                              ? kids.sort((x, y) => x.name.localeCompare(y.name)).map((k) => ({ label: k.name || 'Local Disk (C:)', icon: FolderIcon(16), onClick: () => navigate(k.id) }))
                              : [{ label: 'No subfolders', disabled: true }],
                          );
                        }}
                      >
                        <Glyph name="chevronRight" size={12} />
                      </button>
                    )}
                  </span>
                );
              })}
            </>
          )}
        </div>
        <div className="xp-search">
          <input
            ref={searchRef}
            placeholder={`Search ${locName(loc)}`}
            value={query}
            disabled={loc === 'thispc' || loc === 'network'}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
          <Glyph name="search" size={13} />
        </div>
      </div>

      {/* ---------- command bar ---------- */}
      <div className="xp-cmdbar">
        {isTrash ? (
          <>
            <button className="xp-cmd" disabled={!items.length} onClick={() => void deleteNodes(items.map((n) => n.id), true)}>
              <Glyph name="emptyBin" /> Empty Recycle Bin
            </button>
            <button className="xp-cmd" disabled={!items.length} onClick={() => items.forEach((n) => fs.restore(n.id))}>
              <Glyph name="restoreItem" /> Restore all items
            </button>
            <button className="xp-cmd" disabled={!selected.length} onClick={() => selected.forEach((id) => fs.restore(id))}>
              <Glyph name="restoreItem" /> Restore the selected items
            </button>
            <span className="xp-cmd-sep" />
            {cmd('Delete', 'delete', () => void deleteNodes(selected, true), !selected.length)}
          </>
        ) : (
          <>
            <button
              className="xp-cmd new"
              disabled={!canEdit}
              onClick={(e) =>
                dropdown(e, [
                  { label: 'Folder', icon: FolderIcon(16), shortcut: 'Ctrl+Shift+N', onClick: () => create('folder') },
                  { separator: true },
                  { label: 'Text Document', icon: fileIconFor('a.txt', 16), onClick: () => create('text') },
                ])
              }
            >
              <Glyph name="addCircle" /> <span className="lbl2">New</span> <Glyph name="chevronDown" size={10} className="xp-dd" />
            </button>
            <span className="xp-cmd-sep" />
            {cmd('Cut (Ctrl+X)', 'cut', () => clipCut(selected), !selected.length || sysSelected)}
            {cmd('Copy (Ctrl+C)', 'copy', () => clipCopy(selected), !selected.length)}
            {cmd('Paste (Ctrl+V)', 'paste', () => void pasteInto(loc).then(setSelected), !canEdit || !clipMode)}
            {cmd('Rename (F2)', 'rename', () => setRenaming(selected[0]), !single || sysSelected || isVirtual(loc))}
            {cmd('Share', 'shareIos', share, !selected.length)}
            {cmd('Delete (Delete)', 'delete', () => void deleteNodes(selected), !selected.length || sysSelected)}
            <span className="xp-cmd-sep" />
            <button className="xp-cmd" disabled={!isFolder} onClick={(e) => dropdown(e, sortMenu)}>
              <Glyph name="sort" /> <span className="lbl2">Sort</span> <Glyph name="chevronDown" size={10} className="xp-dd" />
            </button>
            <button className="xp-cmd" onClick={(e) => dropdown(e, viewMenu)}>
              <Glyph name="list" /> <span className="lbl2">View</span> <Glyph name="chevronDown" size={10} className="xp-dd" />
            </button>
            {loc === 'home' && (
            <button className={`xp-cmd ${filter ? 'active' : ''}`} onClick={(e) => dropdown(e, filterMenu)}>
              <Glyph name="filter" /> <span className="lbl2">Filter</span> <Glyph name="chevronDown" size={10} className="xp-dd" />
            </button>
            )}
            {imgSel && (
              <>
                <span className="xp-cmd-sep" />
                <button className="xp-cmd ctx" title="Set as background" onClick={() => setAsWallpaper(single!.id)}>
                  <Glyph name="wallpaper" /> <span className="lbl">Set as background</span>
                </button>
                <button className="xp-cmd ctx" title="Rotate left" onClick={() => rotate(-90)}>
                  <Glyph name="rotateLeft" /> <span className="lbl">Rotate left</span>
                </button>
                <button className="xp-cmd ctx" title="Rotate right" onClick={() => rotate(90)}>
                  <Glyph name="rotateRight" /> <span className="lbl">Rotate right</span>
                </button>
              </>
            )}
            <span className="xp-cmd-sep" />
            <button
              className="xp-cmd icon more"
              title="See more"
              onClick={(e) =>
                dropdown(e, [
                  { label: 'Select all', icon: <Glyph name="check" />, shortcut: 'Ctrl+A', onClick: () => setSelected(items.map((n) => n.id)) },
                  { label: 'Select none', onClick: () => setSelected([]) },
                  { label: 'Invert selection', onClick: () => setSelected(items.filter((n) => !selected.includes(n.id)).map((n) => n.id)) },
                  { separator: true },
                  { label: 'Open in Terminal', icon: <Glyph name="terminal" />, disabled: !isFolder, onClick: () => openWindow('terminal', { cwd: fs.pathOf(loc) }) },
                  { label: 'Properties', icon: <Glyph name="props" />, disabled: !isFolder && !selected.length, onClick: () => showProperties(selected[0] ?? loc) },
                ])
              }
            >
              <Glyph name="more" />
            </button>
          </>
        )}
        <span className="xp-cmd-spacer" />
        <button className={`xp-cmd ${showDetails ? 'active' : ''}`} title="Details pane (Alt+Shift+P)" onClick={() => setShowDetails(!showDetails)}>
          <Glyph name="detailsPane" /> <span className="lbl2">Details</span>
        </button>
      </div>

      {/* ---------- body ---------- */}
      <div className="xp-body">
        {showNav && <NavPane current={loc} onNav={navigate} />}
        <div className="xp-content" onPointerDown={() => rootRef.current?.focus()}>
          {loc === 'home' && (
            <HomeView
              tab={homeTab}
              onTab={(t) => (setHomeTab(t), setSelected([]))}
              items={items}
              showExt={showExt}
              selected={selected}
              onSelect={setSelected}
              onOpen={open}
              onLocate={locate}
              onItemMenu={itemCtx}
              onNav={navigate}
            />
          )}
          {loc === 'gallery' && <GalleryView items={items} selected={selected} onSelect={setSelected} onOpen={open} onItemMenu={itemCtx} />}
          {loc === 'thispc' && <ThisPcView onNav={navigate} />}
          {loc === 'network' && <NetworkView />}
          {isFolder && (
            <FileView
              items={items}
              view={view}
              sort={sort}
              onSort={(key) => setSort((s) => ({ key, asc: s.key === key ? !s.asc : true }))}
              selected={selected}
              onSelect={setSelected}
              onOpen={open}
              renaming={renaming}
              onRenameDone={() => {
                setRenaming(null);
                rootRef.current?.focus();
              }}
              showExt={showExt}
              showLocation={!!query}
              trashView={isTrash}
              emptyText={query || filter ? 'No items match your search.' : isTrash ? 'Recycle Bin is empty.' : 'This folder is empty.'}
              onItemMenu={itemCtx}
              onBgMenu={(e) =>
                openMenu(
                  e,
                  isTrash
                    ? [
                        { label: 'Empty Recycle Bin', icon: <Glyph name="emptyBin" />, disabled: !items.length, onClick: () => void deleteNodes(items.map((n) => n.id), true) },
                        { label: 'Restore all items', icon: <Glyph name="restoreItem" />, disabled: !items.length, onClick: () => items.forEach((n) => fs.restore(n.id)) },
                      ]
                    : folderMenu(loc, {
                        view: viewMenu,
                        sort: sortMenu,
                        onCreated: (id) => {
                          setSelected([id]);
                          setRenaming(id);
                        },
                      }),
                )
              }
            />
          )}
        </div>
        {showDetails && <DetailsPane selected={selected} locNode={node} locName={locName(loc)} showExt={showExt} />}
      </div>

      {/* ---------- status bar ---------- */}
      <div className="xp-status">
        <span>{loc === 'thispc' || loc === 'network' ? '' : `${items.length} item${items.length === 1 ? '' : 's'}`}</span>
        {selected.length > 0 && (
          <span>
            {selected.length} item{selected.length === 1 ? '' : 's'} selected{selSize ? ` ${fmtSize(selSize)}` : ''}
          </span>
        )}
        <span className="xp-status-right">
          <button className={`xp-vbtn ${view === 'details' ? 'on' : ''}`} title="Display information about each item in the window. (Ctrl+Shift+6)" onClick={() => setView('details')}>
            <Glyph name="details" size={14} />
          </button>
          <button className={`xp-vbtn ${view === 'large' ? 'on' : ''}`} title="Display items by using large thumbnails. (Ctrl+Shift+2)" onClick={() => setView('large')}>
            <Glyph name="view" size={14} />
          </button>
        </span>
      </div>
    </div>
  );
}

function ThisPcView({ onNav }: { onNav: (l: Loc) => void }) {
  const home = kernelConfig().homePath;
  const used = useSyncStatus((s) => s.bytesUsed) || fs.sizeOf(fs.getNode(fs.ROOT_ID)!);
  const pct = Math.min(100, (used / QUOTA) * 100);
  return (
    <div className="xp-home">
      <div className="xp-section-title">
        <Glyph name="chevronDown" size={10} /> Folders
      </div>
      <div className="xp-quick">
        {QUICK.map((q) => {
          const n = fs.resolvePath(`${home}/${q}`);
          if (!n) return null;
          return (
            <div key={q} className="xp-quick-item" onDoubleClick={() => onNav(n.id)}>
              {SpecialFolderIcons[q.toLowerCase()](48)}
              <div>{q}</div>
            </div>
          );
        })}
      </div>
      <div className="xp-section-title">
        <Glyph name="chevronDown" size={10} /> Devices and drives
      </div>
      <div className="xp-drive" onDoubleClick={() => onNav(fs.ROOT_ID)}>
        {AppIcons.drive(48)}
        <div className="xp-drive-info">
          <div>Local Disk (C:)</div>
          <div className="xp-drive-bar">
            <i style={{ width: `${Math.max(pct, 1)}%` }} />
          </div>
          <small>
            {fmtSize(QUOTA - used)} free of {fmtSize(QUOTA)}
          </small>
        </div>
      </div>
    </div>
  );
}
