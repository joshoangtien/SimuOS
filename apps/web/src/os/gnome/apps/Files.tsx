import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import type { AppProps, FsNode } from '../../../kernel/types';
import { closeWindow, openWindow, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { launchNode } from '../../../kernel/runtime';
import { useSetting } from '../../../kernel/settings';
import { clipCopy, clipCut, useFileClipboard } from '../../../kernel/clipboard';
import { HeaderEnd, HeaderStart, HeaderTitle } from '../shell/WindowFrame';
import { NodeIcon, Sym } from '../icons';
import { K } from '../flavor';
import { openMenu, openPopover, useUi, type MenuItem } from '../ui';
import {
  DND_TYPE,
  deletePermanently,
  displayPath,
  emptyTrashConfirm,
  fmtDate,
  fmtSize,
  folderMenu,
  homeDir,
  itemMenu,
  newFolderPrompt,
  pasteInto,
  renamePrompt,
  run,
  showProperties,
  trashNodes,
  typeName,
  xdgDir,
} from '../fileops';
import './files.css';

type Loc = { kind: 'dir'; id: string } | { kind: 'recent' } | { kind: 'starred' };
type SortKey = 'name' | 'size' | 'modified' | 'type';

const sameLoc = (a: Loc, b: Loc) => a.kind === b.kind && (a.kind !== 'dir' || a.id === (b as { id: string }).id);

function initialLoc(args: AppProps['args']): Loc {
  if (args.trash) {
    const t = fs.trashDir();
    if (t) return { kind: 'dir', id: t.id };
  }
  if (args.loc === 'recent') return { kind: 'recent' };
  if (args.loc === 'starred') return { kind: 'starred' };
  const n = fs.getNode(args.nodeId) ?? (args.path ? fs.resolvePath(String(args.path)) : undefined);
  if (n?.kind === 'dir') return { kind: 'dir', id: n.id };
  if (n) return { kind: 'dir', id: n.parentId! };
  return { kind: 'dir', id: homeDir().id };
}

export default function Files({ win, args }: AppProps) {
  const [hist, setHist] = useState(() => ({ stack: [initialLoc(args)], i: 0 }));
  const loc = hist.stack[hist.i];
  const [view, setView] = useSetting<'grid' | 'list'>(K.filesView, 'grid');
  const [showHidden, setShowHidden] = useSetting(K.showHidden, false);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'name', desc: false });
  const [zoom, setZoom] = useState(64);
  const [selected, setSelected] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [editingPath, setEditingPath] = useState(false);
  const [pathText, setPathText] = useState('');
  const [band, setBand] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);
  const [sideCollapsed, setSideCollapsed] = useState(false);
  const rev = fs.useVfs((s) => s.rev);
  const clip = useFileClipboard();
  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const trash = fs.trashDir();
  const home = homeDir();

  // A folder that disappeared (deleted/moved to trash) falls back to home.
  const dirNode = loc.kind === 'dir' ? fs.getNode(loc.id) : undefined;
  useEffect(() => {
    if (loc.kind === 'dir' && !dirNode) go({ kind: 'dir', id: home.id }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirNode]);
  const isTrash = loc.kind === 'dir' && loc.id === trash?.id;

  const title =
    loc.kind === 'recent' ? 'Recent' : loc.kind === 'starred' ? 'Starred' : isTrash ? 'Trash' : loc.id === home.id ? 'Home' : loc.id === fs.ROOT_ID ? 'Computer' : (dirNode?.name ?? '');

  useEffect(() => {
    setWindowTitle(win.id, title);
    setWindowArgs(win.id, loc.kind === 'dir' ? (isTrash ? { trash: true } : { nodeId: loc.id }) : { loc: loc.kind });
  }, [title, win.id, loc, isTrash]);

  function go(next: Loc, replace = false) {
    setSelected([]);
    setSearching(false);
    setQuery('');
    setEditingPath(false);
    setHist((h) => {
      if (sameLoc(h.stack[h.i], next)) return h;
      if (replace) {
        const stack = [...h.stack];
        stack[h.i] = next;
        return { stack, i: h.i };
      }
      return { stack: [...h.stack.slice(0, h.i + 1), next], i: h.i + 1 };
    });
  }
  const back = () => hist.i > 0 && (setSelected([]), setHist({ ...hist, i: hist.i - 1 }));
  const forward = () => hist.i < hist.stack.length - 1 && (setSelected([]), setHist({ ...hist, i: hist.i + 1 }));
  const up = () => dirNode?.parentId && go({ kind: 'dir', id: dirNode.parentId });

  // ---------------- items ----------------
  const items = useMemo(() => {
    let list: FsNode[];
    const visible = (n: FsNode) => showHidden || !n.name.startsWith('.');
    const notHiddenPath = (n: FsNode) => showHidden || !fs.pathOf(n.id).split('/').some((p) => p.startsWith('.'));
    if (query && loc.kind === 'dir') list = fs.search(loc.id, query, 300).filter(visible).filter(notHiddenPath);
    else if (loc.kind === 'recent') {
      const all = Object.values(fs.useVfs.getState().nodes);
      list = all
        .filter((n) => n.kind === 'file' && !fs.isInTrash(n.id) && fs.isAncestor(home.id, n.id) && notHiddenPath(n))
        .sort((a, b) => b.modified - a.modified)
        .slice(0, 40);
      if (query) list = list.filter((n) => n.name.toLowerCase().includes(query.toLowerCase()));
    } else if (loc.kind === 'starred') {
      list = Object.values(fs.useVfs.getState().nodes).filter((n) => n.meta.starred && !fs.isInTrash(n.id));
      if (query) list = list.filter((n) => n.name.toLowerCase().includes(query.toLowerCase()));
    } else list = fs.listDir(loc.id).filter(visible);
    if (loc.kind === 'recent' && !query) return list;
    const dir = sort.desc ? -1 : 1;
    return [...list].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
      let r = 0;
      if (sort.key === 'size') r = fs.sizeOf(a) - fs.sizeOf(b);
      else if (sort.key === 'modified') r = a.modified - b.modified;
      else if (sort.key === 'type') r = typeName(a).localeCompare(typeName(b));
      return (r || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc, rev, showHidden, sort, query]);

  const selNodes = selected.map(fs.getNode).filter(Boolean) as FsNode[];
  const cutIds = clip.mode === 'cut' ? clip.ids : [];
  const currentDirId = loc.kind === 'dir' ? loc.id : null;

  const open = (n: FsNode) => {
    if (n.kind === 'dir') go({ kind: 'dir', id: n.id });
    else if (!fs.isInTrash(n.id)) launchNode(n.id);
  };

  // ---------------- menus ----------------
  const bgMenu = (e: React.MouseEvent) => {
    if (!currentDirId) return;
    setSelected([]);
    openMenu(
      e,
      folderMenu(currentDirId, {
        onCreated: (id) => setSelected([id]),
        selectAll: () => setSelected(items.map((i) => i.id)),
      }),
    );
  };

  const mainMenu = (el: HTMLElement) => {
    const items: MenuItem[] = [
      { label: 'New Window', shortcut: 'Ctrl+N', onClick: () => openWindow('files', loc.kind === 'dir' ? { nodeId: loc.id } : {}) },
      { label: 'New Folder…', shortcut: 'Shift+Ctrl+N', disabled: !currentDirId || isTrash, onClick: () => currentDirId && void newFolderPrompt(currentDirId).then((n) => n && setSelected([n.id])) },
      { separator: true },
      { label: 'Show Hidden Files', shortcut: 'Ctrl+H', checked: showHidden, onClick: () => setShowHidden(!showHidden) },
      { label: 'Show Sidebar', shortcut: 'F9', checked: !sideCollapsed, onClick: () => setSideCollapsed(!sideCollapsed) },
      { separator: true },
      {
        label: 'Sort',
        submenu: [
          ...(['name', 'size', 'modified', 'type'] as SortKey[]).map((k) => ({
            label: k === 'name' ? 'A–Z' : k === 'modified' ? 'Last Modified' : k[0].toUpperCase() + k.slice(1),
            checked: sort.key === k,
            onClick: () => setSort({ key: k, desc: sort.key === k ? sort.desc : k !== 'name' }),
          })),
          { separator: true },
          { label: 'Reversed Order', checked: sort.desc, onClick: () => setSort({ ...sort, desc: !sort.desc }) },
        ],
      },
      { separator: true },
      { label: 'Properties', disabled: !currentDirId, onClick: () => currentDirId && showProperties(currentDirId) },
      { label: 'Keyboard Shortcuts', onClick: () => openWindow('settings', { page: 'keyboard' }) },
    ];
    openPopover(el, items);
  };

  // ---------------- keyboard ----------------
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    const ids = selected;
    if (e.ctrlKey && e.shiftKey && k === 'n') {
      e.preventDefault();
      if (currentDirId && !isTrash) void newFolderPrompt(currentDirId).then((n) => n && setSelected([n.id]));
    } else if (e.ctrlKey && k === 'a') {
      e.preventDefault();
      setSelected(items.map((i) => i.id));
    } else if (e.ctrlKey && k === 'c' && ids.length) clipCopy(ids);
    else if (e.ctrlKey && k === 'x' && ids.length) clipCut(ids);
    else if (e.ctrlKey && k === 'v' && currentDirId && !isTrash) void pasteInto(currentDirId).then((n) => n.length && setSelected(n));
    else if (e.ctrlKey && k === 'h') {
      e.preventDefault();
      setShowHidden(!showHidden);
    } else if (e.ctrlKey && k === 'l') {
      e.preventDefault();
      startPathEdit();
    } else if (e.ctrlKey && k === 'f') {
      e.preventDefault();
      setSearching(true);
      requestAnimationFrame(() => searchRef.current?.focus());
    } else if (e.ctrlKey && k === 'n') {
      e.preventDefault();
      openWindow('files', loc.kind === 'dir' ? { nodeId: loc.id } : {});
    } else if (e.ctrlKey && k === 'w') {
      e.preventDefault();
      void closeWindow(win.id);
    } else if (e.ctrlKey && (k === '+' || k === '=')) {
      e.preventDefault();
      setZoom((z) => Math.min(128, z + 16));
    } else if (e.ctrlKey && k === '-') {
      e.preventDefault();
      setZoom((z) => Math.max(32, z - 16));
    } else if (e.ctrlKey && k === '1') setView('list');
    else if (e.ctrlKey && k === '2') setView('grid');
    else if (e.key === 'Delete' && ids.length) void (e.shiftKey || isTrash ? deletePermanently(ids) : trashNodes(ids));
    else if (e.key === 'F2' && ids.length === 1) void renamePrompt(ids[0]);
    else if (e.key === 'F9') setSideCollapsed((c) => !c);
    else if (e.key === 'Enter' && e.altKey && ids.length === 1) showProperties(ids[0]);
    else if (e.key === 'Enter' && selNodes.length) selNodes.forEach(open);
    else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowLeft')) back();
    else if (e.altKey && e.key === 'ArrowRight') forward();
    else if (e.altKey && e.key === 'ArrowUp') up();
    else if (e.altKey && e.key === 'Home') go({ kind: 'dir', id: home.id });
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) && items.length) {
      e.preventDefault();
      const cur = items.findIndex((i) => i.id === selected[selected.length - 1]);
      const perRow = view === 'grid' ? Math.max(1, Math.floor((viewRef.current?.clientWidth ?? 600) / (zoom + 56))) : 1;
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow, Home: -1e9, End: 1e9 }[e.key]!;
      if (view === 'list' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      const next = Math.max(0, Math.min(items.length - 1, cur < 0 ? 0 : cur + delta));
      setSelected([items[next].id]);
      viewRef.current?.querySelector(`[data-id="${items[next].id}"]`)?.scrollIntoView({ block: 'nearest' });
    } else if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1 && e.key !== ' ' && loc.kind === 'dir') {
      // Type-ahead starts a search, like Nautilus.
      setSearching(true);
      setQuery(e.key);
      requestAnimationFrame(() => searchRef.current?.focus());
    } else if (e.key === 'Escape') {
      if (searching) (setSearching(false), setQuery(''));
      else setSelected([]);
    }
  };

  const startPathEdit = () => {
    if (loc.kind !== 'dir') return;
    setPathText(fs.pathOf(loc.id));
    setEditingPath(true);
  };

  // ---------------- selection & drag ----------------
  const onItemDown = (e: React.PointerEvent, id: string) => {
    if (e.button === 2 && selected.includes(id)) return;
    if (e.ctrlKey) setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    else if (e.shiftKey && selected.length) {
      const a = items.findIndex((i) => i.id === selected[0]);
      const b = items.findIndex((i) => i.id === id);
      setSelected(items.slice(Math.min(a, b), Math.max(a, b) + 1).map((i) => i.id));
    } else if (!selected.includes(id)) setSelected([id]);
  };

  const onBgDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-id]')) return;
    rootRef.current?.focus();
    const add = e.ctrlKey ? selected : [];
    setSelected(add);
    const box = viewRef.current!;
    const r0 = box.getBoundingClientRect();
    const x0 = e.clientX - r0.left + box.scrollLeft;
    const y0 = e.clientY - r0.top + box.scrollTop;
    const onMove = (ev: PointerEvent) => {
      const r = box.getBoundingClientRect();
      const x1 = ev.clientX - r.left + box.scrollLeft;
      const y1 = ev.clientY - r.top + box.scrollTop;
      setBand({ x0, y0, x1, y1 });
      const [l, rr] = [Math.min(x0, x1), Math.max(x0, x1)];
      const [t, b] = [Math.min(y0, y1), Math.max(y0, y1)];
      const hits: string[] = [];
      box.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
        const er = el.getBoundingClientRect();
        const ex = er.left - r.left + box.scrollLeft;
        const ey = er.top - r.top + box.scrollTop;
        if (ex < rr && ex + er.width > l && ey < b && ey + er.height > t) hits.push(el.dataset.id!);
      });
      setSelected([...new Set([...add, ...hits])]);
    };
    const onUp = () => {
      setBand(null);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  const dropInto = (targetId: string, e: React.DragEvent) => {
    const ids = (JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]') as string[]).filter((id) => id !== targetId && fs.getNode(id));
    if (!ids.length) return;
    if (targetId === trash?.id) return void trashNodes(ids);
    for (const id of ids) {
      if (fs.getNode(id)?.parentId === targetId && !e.ctrlKey) continue;
      void run(() => (e.ctrlKey ? fs.copy(id, targetId) : fs.move(id, targetId)));
    }
  };

  const dragProps = (n: FsNode) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      const ids = selected.includes(n.id) ? selected : [n.id];
      if (!selected.includes(n.id)) setSelected([n.id]);
      e.dataTransfer.setData(DND_TYPE, JSON.stringify(ids));
      e.dataTransfer.effectAllowed = 'copyMove';
      useUi.setState({ dragging: true });
    },
    onDragEnd: () => useUi.setState({ dragging: false }),
    ...(n.kind === 'dir'
      ? {
          onDragOver: (e: React.DragEvent) => {
            if (e.dataTransfer.types.includes(DND_TYPE) && !selected.includes(n.id)) {
              e.preventDefault();
              e.stopPropagation();
              setDropOn(n.id);
            }
          },
          onDragLeave: () => setDropOn((d) => (d === n.id ? null : d)),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setDropOn(null);
            dropInto(n.id, e);
          },
        }
      : {}),
  });

  const itemProps = (n: FsNode) => ({
    'data-id': n.id,
    onPointerDown: (e: React.PointerEvent) => onItemDown(e, n.id),
    onDoubleClick: () => open(n),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const ids = selected.includes(n.id) ? selected : [n.id];
      if (!selected.includes(n.id)) setSelected([n.id]);
      openMenu(e, itemMenu(ids, { onOpen: (id) => open(fs.getNode(id)!) }));
    },
    ...dragProps(n),
  });

  // ---------------- sidebar ----------------
  const places: { key: string; label: string; icon: string; loc: Loc }[] = [
    { key: 'recent', label: 'Recent', icon: 'recent', loc: { kind: 'recent' } },
    { key: 'starred', label: 'Starred', icon: 'star', loc: { kind: 'starred' } },
    { key: 'home', label: 'Home', icon: 'home', loc: { kind: 'dir', id: home.id } },
    ...(['Desktop', 'Documents', 'Downloads', 'Music', 'Pictures', 'Videos'] as const)
      .map((n) => ({ n, node: xdgDir(n) }))
      .filter((x) => x.node)
      .map(({ n, node }) => ({ key: n, label: n, icon: n.toLowerCase(), loc: { kind: 'dir', id: node!.id } as Loc })),
    ...(trash ? [{ key: 'trash', label: 'Trash', icon: 'trash', loc: { kind: 'dir', id: trash.id } as Loc }] : []),
  ];
  const bookmarks = (Object.values(fs.useVfs.getState().nodes) as FsNode[]).filter((n) => n.kind === 'dir' && n.meta.starred && !fs.isInTrash(n.id));
  const trashCount = trash ? fs.listDir(trash.id).length : 0;

  // ---------------- path bar ----------------
  const crumbs: { id: string; name: string }[] = [];
  if (loc.kind === 'dir') {
    for (let n = fs.getNode(loc.id); n; n = fs.getNode(n.parentId)) {
      crumbs.unshift({ id: n.id, name: n.id === home.id ? 'Home' : n.id === trash?.id ? 'Trash' : n.name || 'Computer' });
      if (n.id === home.id || n.id === trash?.id) break;
    }
  }

  const statusText = (() => {
    if (!selNodes.length) return null;
    if (selNodes.length === 1) {
      const n = selNodes[0];
      return n.kind === 'dir' ? `“${n.name}” selected (containing ${fs.listDir(n.id).length} items)` : `“${n.name}” selected (${fmtSize(fs.sizeOf(n))})`;
    }
    const size = selNodes.reduce((a, n) => a + fs.sizeOf(n), 0);
    return `${selNodes.length} items selected (${fmtSize(size)})`;
  })();

  const emptyMsg = query
    ? { icon: 'search', title: 'No Results Found', sub: 'Try a different search.' }
    : loc.kind === 'recent'
      ? { icon: 'recent', title: 'No Recent Files', sub: '' }
      : loc.kind === 'starred'
        ? { icon: 'star', title: 'No Starred Files', sub: 'Use “Star” from the context menu to add files here.' }
        : isTrash
          ? { icon: 'trash', title: 'Trash is Empty', sub: '' }
          : { icon: 'open', title: 'Folder is Empty', sub: '' };

  return (
    <div className={`files ${sideCollapsed ? 'no-side' : ''}`} ref={rootRef} tabIndex={-1} onKeyDown={onKey}>
      <HeaderStart>
        <button className="gn-hb-btn" disabled={hist.i === 0} onClick={back} title="Back">
          <Sym name="back" />
        </button>
        <button className="gn-hb-btn" disabled={hist.i >= hist.stack.length - 1} onClick={forward} title="Forward">
          <Sym name="forward" />
        </button>
      </HeaderStart>
      <HeaderTitle>
        {searching ? (
          <div className="gn-hb-search gn-hb-nodrag">
            <Sym name="search" size={14} />
            <input
              ref={searchRef}
              autoFocus
              value={query}
              placeholder={`Search ${title}`}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearching(false);
                  setQuery('');
                  rootRef.current?.focus();
                } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
                  if (items[0]) setSelected([items[0].id]);
                  rootRef.current?.focus();
                  if (e.key === 'Enter' && items[0]) open(items[0]);
                }
              }}
            />
          </div>
        ) : editingPath ? (
          <form
            className="gn-hb-search gn-hb-nodrag"
            onSubmit={(e) => {
              e.preventDefault();
              const p = pathText.trim().replace(/^~/, fs.pathOf(home.id));
              const n = fs.resolvePath(p.startsWith('/') ? p : fs.pathOf(loc.kind === 'dir' ? loc.id : home.id) + '/' + p);
              if (n?.kind === 'dir') go({ kind: 'dir', id: n.id });
              else if (n) launchNode(n.id);
              setEditingPath(false);
              rootRef.current?.focus();
            }}
          >
            <input autoFocus value={pathText} onChange={(e) => setPathText(e.target.value)} onBlur={() => setEditingPath(false)} onFocus={(e) => e.target.select()} onKeyDown={(e) => e.key === 'Escape' && setEditingPath(false)} />
          </form>
        ) : loc.kind === 'dir' ? (
          <div className="gn-pathbar gn-hb-nodrag" onDoubleClick={startPathEdit}>
            {crumbs.map((c, i) => (
              <button
                key={c.id}
                className={i === crumbs.length - 1 ? 'cur' : ''}
                onClick={() => (i === crumbs.length - 1 ? undefined : go({ kind: 'dir', id: c.id }))}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openMenu(e, folderMenu(c.id));
                }}
                onDragOver={(e) => e.dataTransfer.types.includes(DND_TYPE) && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  dropInto(c.id, e);
                }}
              >
                {c.id === home.id && <Sym name="home" size={14} />}
                {c.id === trash?.id && <Sym name="trash" size={14} />}
                {c.name}
              </button>
            ))}
            <button className="gn-pathbar-menu" title="Current folder menu" onClick={(e) => currentDirId && openPopover(e.currentTarget, folderMenu(currentDirId, { onCreated: (id) => setSelected([id]) }))}>
              <Sym name="more" size={14} />
            </button>
          </div>
        ) : (
          <span className="gn-hb-title-text">{title}</span>
        )}
      </HeaderTitle>
      <HeaderEnd>
        <button className={`gn-hb-btn ${searching ? 'on' : ''}`} title="Search" onClick={() => (searching ? (setSearching(false), setQuery('')) : (setSearching(true), requestAnimationFrame(() => searchRef.current?.focus())))}>
          <Sym name="search" />
        </button>
        <button className="gn-hb-btn" title={view === 'grid' ? 'List View' : 'Grid View'} onClick={() => setView(view === 'grid' ? 'list' : 'grid')}>
          <Sym name={view === 'grid' ? 'list' : 'grid'} />
        </button>
        <button className="gn-hb-btn" title="Main Menu" onClick={(e) => mainMenu(e.currentTarget)}>
          <Sym name="menu" />
        </button>
      </HeaderEnd>

      {!sideCollapsed && (
        <nav className="files-side">
          {places.map((p, i) => (
            <div key={p.key}>
              {(i === 2 || p.key === 'trash') && <div className="files-side-sep" />}
              <button
                className={`files-side-item ${sameLoc(loc, p.loc) ? 'on' : ''} ${p.loc.kind === 'dir' && dropOn === `side:${p.loc.id}` ? 'drop' : ''}`}
                onClick={() => go(p.loc)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (p.key === 'trash') openMenu(e, [{ label: 'Empty Trash…', disabled: !trashCount, onClick: () => void emptyTrashConfirm() }]);
                  else if (p.loc.kind === 'dir') {
                    const id = p.loc.id;
                    openMenu(e, [
                      { label: 'Open', onClick: () => go(p.loc) },
                      { label: 'Open in New Window', onClick: () => openWindow('files', { nodeId: id }) },
                      { label: 'Open in Terminal', onClick: () => openWindow('terminal', { cwd: fs.pathOf(id) }) },
                      { label: 'Properties', onClick: () => showProperties(id) },
                    ]);
                  }
                }}
                onDragOver={(e) => {
                  if (p.loc.kind === 'dir' && e.dataTransfer.types.includes(DND_TYPE)) {
                    e.preventDefault();
                    setDropOn(`side:${p.loc.id}`);
                  }
                }}
                onDragLeave={() => setDropOn(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropOn(null);
                  if (p.loc.kind === 'dir') dropInto(p.loc.id, e);
                }}
              >
                <Sym name={p.key === 'trash' && trashCount ? 'trash' : p.icon} />
                <span>{p.label}</span>
              </button>
            </div>
          ))}
          {bookmarks.length > 0 && <div className="files-side-sep" />}
          {bookmarks.map((b) => (
            <button key={b.id} className={`files-side-item ${loc.kind === 'dir' && loc.id === b.id ? 'on' : ''}`} onClick={() => go({ kind: 'dir', id: b.id })}>
              <Sym name="open" />
              <span>{b.name}</span>
            </button>
          ))}
          <div className="files-side-sep" />
          <button className={`files-side-item ${loc.kind === 'dir' && loc.id === fs.ROOT_ID ? 'on' : ''}`} onClick={() => go({ kind: 'dir', id: fs.ROOT_ID })}>
            <Sym name="drive" />
            <span>Other Locations</span>
          </button>
        </nav>
      )}

      <div className="files-main">
        {isTrash && trashCount > 0 && (
          <div className="files-banner">
            <span>Items in the Trash can be restored or permanently deleted.</span>
            <button className="gn-btn" disabled={!selected.length} onClick={() => selNodes.forEach((n) => fs.restore(n.id))}>
              Restore
            </button>
            <button className="gn-btn destructive" onClick={() => void emptyTrashConfirm()}>
              Empty…
            </button>
          </div>
        )}
        <div
          ref={viewRef}
          className={`files-view ${view}`}
          style={{ ['--zoom' as string]: `${zoom}px` }}
          onPointerDown={onBgDown}
          onContextMenu={(e) => {
            if ((e.target as HTMLElement).closest('[data-id]')) return;
            e.preventDefault();
            bgMenu(e);
          }}
          onDragOver={(e) => {
            if (currentDirId && e.dataTransfer.types.includes(DND_TYPE)) {
              e.preventDefault();
              e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (currentDirId) dropInto(currentDirId, e);
          }}
        >
          {view === 'list' && items.length > 0 && (
            <div className="files-list-head">
              {(
                [
                  ['name', 'Name'],
                  ['size', 'Size'],
                  ['modified', isTrash ? 'Trashed On' : 'Modified'],
                ] as [SortKey, string][]
              ).map(([k, label]) => (
                <button key={k} className={`col-${k}`} onClick={() => setSort({ key: k, desc: sort.key === k ? !sort.desc : false })}>
                  {label}
                  {sort.key === k && <Sym name={sort.desc ? 'down' : 'up'} size={12} />}
                </button>
              ))}
              {(isTrash || query || loc.kind !== 'dir') && <span className="col-loc">{isTrash ? 'Original Location' : 'Location'}</span>}
            </div>
          )}
          {view === 'grid'
            ? items.map((n) => (
                <div key={n.id} className={`files-tile ${selected.includes(n.id) ? 'sel' : ''} ${cutIds.includes(n.id) ? 'cut' : ''} ${dropOn === n.id ? 'drop' : ''}`} {...itemProps(n)}>
                  <span className="files-tile-icon">
                    <NodeIcon node={n} size={zoom} />
                    {Boolean(n.meta.starred) && <span className="files-star"><Sym name="starred" size={12} /></span>}
                  </span>
                  <span className="files-tile-name">{n.name}</span>
                  {(query || loc.kind !== 'dir') && <span className="files-tile-loc">{displayPath(n.parentId!)}</span>}
                </div>
              ))
            : items.map((n) => (
                <div key={n.id} className={`files-row ${selected.includes(n.id) ? 'sel' : ''} ${cutIds.includes(n.id) ? 'cut' : ''} ${dropOn === n.id ? 'drop' : ''}`} {...itemProps(n)}>
                  <span className="col-name">
                    <NodeIcon node={n} size={24} />
                    <span>{n.name}</span>
                    {Boolean(n.meta.starred) && <Sym name="starred" size={12} className="files-row-star" />}
                  </span>
                  <span className="col-size">{n.kind === 'dir' ? `${fs.listDir(n.id).length} items` : fmtSize(fs.sizeOf(n))}</span>
                  <span className="col-modified">{fmtDate(isTrash ? Number(n.meta.trashedAt ?? n.modified) : n.modified)}</span>
                  {(isTrash || query || loc.kind !== 'dir') && (
                    <span className="col-loc">{isTrash ? (fs.getNode(n.meta.trashedFrom as string) ? displayPath(n.meta.trashedFrom as string) : '—') : displayPath(n.parentId!)}</span>
                  )}
                </div>
              ))}
          {!items.length && (
            <div className="files-empty">
              <Sym name={emptyMsg.icon} size={96} weight={0.9} />
              <b>{emptyMsg.title}</b>
              {emptyMsg.sub && <span>{emptyMsg.sub}</span>}
            </div>
          )}
          {band && (
            <div
              className="gn-band"
              style={{ position: 'absolute', left: Math.min(band.x0, band.x1), top: Math.min(band.y0, band.y1), width: Math.abs(band.x1 - band.x0), height: Math.abs(band.y1 - band.y0) }}
            />
          )}
        </div>
        {statusText && <div className="files-floatbar">{statusText}</div>}
      </div>
    </div>
  );
}
