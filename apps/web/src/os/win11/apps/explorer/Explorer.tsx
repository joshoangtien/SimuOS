import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../../kernel/vfs';
import type { AppProps, FsNode } from '../../../../kernel/types';
import { kernelConfig } from '../../../../kernel/apps';
import { setWindowArgs, setWindowTitle, openWindow } from '../../../../kernel/windows';
import { launchNode } from '../../../../kernel/runtime';
import { clipCopy, clipCut, useFileClipboard } from '../../../../kernel/clipboard';
import { useSyncStatus } from '../../../../kernel/sync';
import { AppIcons, Glyph, SpecialFolderIcons } from '../../icons';
import { alertDialog, openMenu, type MenuItem } from '../../ui';
import { winPaths } from '../../paths';
import { deleteNodes, folderMenu, fmtSize, itemMenu, newFolder, newTextFile, pasteInto, run, showProperties } from '../../fileops';
import { nodeIcon } from '../../shell/Desktop';
import NavPane, { QUICK, type Loc } from './NavPane';
import FileView, { type SortKey, type ViewMode } from './FileView';
import { useSetting } from '../../../../kernel/settings';
import './explorer.css';

const QUOTA = 64 * 1024 * 1024;

function locName(loc: Loc) {
  if (loc === 'home') return 'Home';
  if (loc === 'thispc') return 'This PC';
  const n = fs.getNode(loc);
  if (!n) return 'Home';
  if (fs.trashDir()?.id === loc) return 'Recycle Bin';
  return n.name || 'Local Disk (C:)';
}

/** Breadcrumb segments for a location. */
function crumbs(loc: Loc): { loc: Loc; name: string }[] {
  if (loc === 'home' || loc === 'thispc') return [{ loc, name: locName(loc) }];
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
  if (low === 'this pc' || low === 'computer') return 'thispc';
  if (low === 'recycle bin' || low === 'shell:recyclebinfolder') return fs.trashDir()?.id ?? null;
  const q = QUICK.find((x) => x.toLowerCase() === low);
  if (q) return fs.resolvePath(`${kernelConfig().homePath}/${q}`)?.id ?? null;
  const n = fs.resolvePath(winPaths.toPosix(t, '/'));
  return n?.kind === 'dir' ? n.id : null;
}

export default function Explorer({ win, args }: AppProps) {
  const initial: Loc = ((args.nodeId && fs.getNode(args.nodeId)?.kind === 'dir' ? args.nodeId : (args.loc as Loc)) as Loc | undefined) ?? 'home';
  const [hist, setHist] = useState<{ stack: Loc[]; i: number }>({ stack: [initial], i: 0 });
  const loc = hist.stack[hist.i];
  const [selected, setSelected] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [editAddr, setEditAddr] = useState<string | null>(null);
  const [view, setView] = useSetting<ViewMode>('explorer.view', 'medium');
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: 'name', asc: true });
  const [showNav] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const clipMode = useFileClipboard((s) => s.mode);
  fs.useVfs((s) => s.rev);

  const node = loc === 'home' || loc === 'thispc' ? undefined : fs.getNode(loc);
  const trash = fs.trashDir();
  const isTrash = !!trash && loc === trash.id;
  const isFolder = !!node && node.kind === 'dir';

  // Navigating to a folder that was deleted: fall back to its parent or Home.
  useEffect(() => {
    if (loc !== 'home' && loc !== 'thispc' && (!node || fs.isInTrash(loc))) navigate('home', true);
  });

  // Reopen in a specific folder (single-instance re-launch with new args).
  useEffect(() => {
    if (args.nodeId && args.nodeId !== loc && fs.getNode(args.nodeId)?.kind === 'dir') navigate(args.nodeId);
    // eslint-disable-next-line
  }, [args._ts]);

  useEffect(() => {
    setWindowTitle(win.id, locName(loc));
  }, [loc, win.id, node?.name]);

  const navigate = (l: Loc, replace = false) => {
    setSelected([]);
    setRenaming(null);
    setQuery('');
    setEditAddr(null);
    setHist((h) => {
      if (replace) {
        const stack = [...h.stack];
        stack[h.i] = l;
        return { stack, i: h.i };
      }
      if (h.stack[h.i] === l) return h;
      return { stack: [...h.stack.slice(0, h.i + 1), l], i: h.i + 1 };
    });
    setWindowArgs(win.id, { loc: l });
  };
  const back = () => hist.i > 0 && (setSelected([]), setHist({ ...hist, i: hist.i - 1 }));
  const fwd = () => hist.i < hist.stack.length - 1 && (setSelected([]), setHist({ ...hist, i: hist.i + 1 }));
  const up = () => {
    if (node?.parentId) navigate(node.parentId);
    else if (node) navigate('thispc');
  };

  const items: FsNode[] = useMemo(() => {
    if (!isFolder) return [];
    if (query.trim()) return fs.search(loc, query.trim(), 500);
    return fs.listDir(loc).filter((n) => !n.meta.hidden);
    // eslint-disable-next-line
  }, [loc, query, isFolder, fs.useVfs.getState().rev]);

  const open = (n: FsNode) => {
    if (isTrash) return showProperties(n.id);
    if (n.kind === 'dir') navigate(n.id);
    else launchNode(n.id);
  };

  const create = (kind: 'folder' | 'text') => {
    if (!isFolder) return;
    void run(() => {
      const n = kind === 'folder' ? newFolder(loc) : newTextFile(loc);
      setSelected([n.id]);
      setRenaming(n.id);
    });
  };

  const viewMenu: MenuItem[] = (
    [
      ['large', 'Large icons'],
      ['medium', 'Medium icons'],
      ['list', 'List'],
      ['details', 'Details'],
    ] as [ViewMode, string][]
  ).map(([k, l]) => ({ label: l, checked: view === k, radio: true, onClick: () => setView(k) }));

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

  const onKey = (e: React.KeyboardEvent) => {
    if (renaming || (e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.key === 'Delete') void deleteNodes(selected, e.shiftKey);
    else if (e.key === 'F2' && selected.length === 1 && !isTrash) setRenaming(selected[0]);
    else if (e.key === 'Enter' && selected.length) selected.map((id) => fs.getNode(id)).forEach((n) => n && open(n));
    else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowLeft')) back();
    else if (e.altKey && e.key === 'ArrowRight') fwd();
    else if (e.altKey && e.key === 'ArrowUp') up();
    else if (e.key === 'F5') e.preventDefault();
    else if (e.ctrlKey && e.shiftKey && k === 'n') (e.preventDefault(), create('folder'));
    else if (e.ctrlKey && k === 'a') (e.preventDefault(), setSelected(items.map((n) => n.id)));
    else if (e.ctrlKey && k === 'c' && selected.length) clipCopy(selected);
    else if (e.ctrlKey && k === 'x' && selected.length) clipCut(selected);
    else if (e.ctrlKey && k === 'v' && isFolder && !isTrash) void pasteInto(loc).then((ids) => setSelected(ids));
    else if (e.ctrlKey && (k === 'f' || k === 'e')) (e.preventDefault(), searchRef.current?.focus());
    else if ((e.ctrlKey && k === 'l') || (e.altKey && k === 'd')) (e.preventDefault(), setEditAddr(addressText()));
    else if (e.altKey && e.key === 'Enter' && selected.length === 1) showProperties(selected[0]);
    else if (!e.ctrlKey && !e.altKey && e.key.length === 1) {
      // Type-ahead: jump to the first item starting with the typed letter.
      const hit = items.filter((n) => n.name.toLowerCase().startsWith(k)).sort((a, b) => a.name.localeCompare(b.name))[0];
      if (hit) setSelected([hit.id]);
    }
  };

  const addressText = () => (isFolder ? (isTrash ? 'Recycle Bin' : winPaths.display(fs.pathOf(loc))) : locName(loc));

  const selSize = selected.reduce((a, id) => {
    const n = fs.getNode(id);
    return a + (n?.kind === 'file' ? fs.sizeOf(n) : 0);
  }, 0);

  const canEdit = isFolder && !isTrash;
  const sysSelected = selected.some((id) => fs.getNode(id)?.meta.system);

  return (
    <div className="xp" ref={rootRef} tabIndex={-1} onKeyDown={onKey}>
      {/* ---------- address row ---------- */}
      <div className="xp-addr-row">
        <button className="xp-nav" onClick={back} disabled={hist.i === 0} title="Back (Alt+Left)">
          <Glyph name="back" />
        </button>
        <button className="xp-nav" onClick={fwd} disabled={hist.i >= hist.stack.length - 1} title="Forward (Alt+Right)">
          <Glyph name="forward" />
        </button>
        <button className="xp-nav" onClick={up} disabled={!node} title="Up (Alt+Up)">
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
              <span className="xp-addr-icon">
                {loc === 'home' ? <Glyph name="home" /> : loc === 'thispc' ? AppIcons.thispc(16) : isTrash ? AppIcons.recycle(16) : node ? nodeIcon(node, 16) : null}
              </span>
              <Glyph name="chevronRight" size={10} className="xp-crumb-sep" />
              {crumbs(loc).map((c, i, arr) => (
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
                  {i < arr.length - 1 && <Glyph name="chevronRight" size={10} className="xp-crumb-sep" />}
                </span>
              ))}
            </>
          )}
        </div>
        <div className="xp-search">
          <input
            ref={searchRef}
            placeholder={`Search ${locName(loc)}`}
            value={query}
            disabled={!isFolder}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
          <Glyph name="search" size={14} />
        </div>
      </div>

      {/* ---------- command bar ---------- */}
      <div className="xp-cmdbar">
        {isTrash ? (
          <>
            <button
              className="xp-cmd"
              disabled={!items.length}
              onClick={() => void deleteNodes(items.map((n) => n.id), true)}
            >
              <Glyph name="emptyBin" /> Empty Recycle Bin
            </button>
            <button className="xp-cmd" disabled={!items.length} onClick={() => items.forEach((n) => fs.restore(n.id))}>
              <Glyph name="restoreItem" /> Restore all items
            </button>
            <button className="xp-cmd" disabled={!selected.length} onClick={() => selected.forEach((id) => fs.restore(id))}>
              <Glyph name="restoreItem" /> Restore the selected items
            </button>
            <span className="xp-cmd-sep" />
            <button className="xp-cmd icon" disabled={!selected.length} title="Delete" onClick={() => void deleteNodes(selected, true)}>
              <Glyph name="delete" />
            </button>
          </>
        ) : (
          <>
            <button
              className="xp-cmd new"
              disabled={!canEdit}
              onClick={(e) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                openMenu({ clientX: r.left, clientY: r.bottom + 4 }, [
                  { label: 'Folder', icon: <Glyph name="newFolder" />, shortcut: 'Ctrl+Shift+N', onClick: () => create('folder') },
                  { separator: true },
                  { label: 'Text Document', icon: <Glyph name="newFile" />, onClick: () => create('text') },
                ]);
              }}
            >
              <Glyph name="plus" /> New <Glyph name="chevronDown" size={10} />
            </button>
            <span className="xp-cmd-sep" />
            <button className="xp-cmd icon" title="Cut (Ctrl+X)" disabled={!selected.length || sysSelected} onClick={() => clipCut(selected)}>
              <Glyph name="cut" />
            </button>
            <button className="xp-cmd icon" title="Copy (Ctrl+C)" disabled={!selected.length} onClick={() => clipCopy(selected)}>
              <Glyph name="copy" />
            </button>
            <button className="xp-cmd icon" title="Paste (Ctrl+V)" disabled={!canEdit || !clipMode} onClick={() => void pasteInto(loc).then(setSelected)}>
              <Glyph name="paste" />
            </button>
            <button className="xp-cmd icon" title="Rename (F2)" disabled={selected.length !== 1 || sysSelected} onClick={() => setRenaming(selected[0])}>
              <Glyph name="rename" />
            </button>
            <button className="xp-cmd icon" title="Delete (Del)" disabled={!selected.length || sysSelected} onClick={() => void deleteNodes(selected)}>
              <Glyph name="delete" />
            </button>
            <span className="xp-cmd-sep" />
            <button
              className="xp-cmd"
              disabled={!isFolder}
              onClick={(e) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                openMenu({ clientX: r.left, clientY: r.bottom + 4 }, sortMenu);
              }}
            >
              <Glyph name="sort" /> Sort <Glyph name="chevronDown" size={10} />
            </button>
            <button
              className="xp-cmd"
              onClick={(e) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                openMenu({ clientX: r.left, clientY: r.bottom + 4 }, viewMenu);
              }}
            >
              <Glyph name="view" /> View <Glyph name="chevronDown" size={10} />
            </button>
            <button
              className="xp-cmd icon"
              title="See more"
              onClick={(e) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                openMenu({ clientX: r.left, clientY: r.bottom + 4 }, [
                  { label: 'Select all', icon: <Glyph name="check" />, shortcut: 'Ctrl+A', onClick: () => setSelected(items.map((n) => n.id)) },
                  { label: 'Select none', onClick: () => setSelected([]) },
                  { label: 'Invert selection', onClick: () => setSelected(items.filter((n) => !selected.includes(n.id)).map((n) => n.id)) },
                  { separator: true },
                  { label: 'Open in Terminal', icon: <Glyph name="terminal" />, disabled: !isFolder, onClick: () => openWindow('terminal', { cwd: fs.pathOf(loc) }) },
                  { label: 'Properties', icon: <Glyph name="props" />, disabled: !isFolder && !selected.length, onClick: () => showProperties(selected[0] ?? loc) },
                ]);
              }}
            >
              <Glyph name="more" weight={2.5} />
            </button>
          </>
        )}
      </div>

      {/* ---------- body ---------- */}
      <div className="xp-body">
        {showNav && <NavPane current={loc} onNav={navigate} />}
        <div className="xp-content" onPointerDown={() => rootRef.current?.focus()}>
          {loc === 'home' && <HomeView onNav={navigate} />}
          {loc === 'thispc' && <ThisPcView onNav={navigate} />}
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
              showLocation={!!query}
              trashView={isTrash}
              emptyText={query ? 'No items match your search.' : isTrash ? 'Recycle Bin is empty.' : 'This folder is empty.'}
              onItemMenu={(e, ids) => {
                const { items: mi, quick } = itemMenu(ids, { onRename: setRenaming, onOpen: (id) => open(fs.getNode(id)!) });
                openMenu(e, mi, isTrash ? undefined : quick);
              }}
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
      </div>

      {/* ---------- status bar ---------- */}
      <div className="xp-status">
        <span>{isFolder ? `${items.length} item${items.length === 1 ? '' : 's'}` : ''}</span>
        {selected.length > 0 && (
          <span>
            {selected.length} item{selected.length === 1 ? '' : 's'} selected {selSize ? fmtSize(selSize) : ''}
          </span>
        )}
        <span className="xp-status-right">
          <button className={`xp-vbtn ${view === 'details' ? 'on' : ''}`} title="Details" onClick={() => setView('details')}>
            <Glyph name="details" size={14} />
          </button>
          <button className={`xp-vbtn ${view === 'large' || view === 'medium' ? 'on' : ''}`} title="Large icons" onClick={() => setView('large')}>
            <Glyph name="view" size={14} />
          </button>
        </span>
      </div>
    </div>
  );
}

function HomeView({ onNav }: { onNav: (l: Loc) => void }) {
  const home = kernelConfig().homePath;
  const nodes = fs.useVfs((s) => s.nodes);
  const recent = useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.kind === 'file' && !fs.isInTrash(n.id) && fs.pathOf(n.id).startsWith(home))
        .sort((a, b) => b.modified - a.modified)
        .slice(0, 12),
    [nodes, home],
  );
  return (
    <div className="xp-home">
      <div className="xp-section-title">
        <Glyph name="chevronDown" size={10} /> Quick access
      </div>
      <div className="xp-quick">
        {QUICK.map((q) => {
          const n = fs.resolvePath(`${home}/${q}`);
          if (!n) return null;
          return (
            <div key={q} className="xp-quick-item" onDoubleClick={() => onNav(n.id)} onClick={() => onNav(n.id)}>
              {SpecialFolderIcons[q.toLowerCase()](48)}
              <div>
                <div>{q}</div>
                <small>Stored locally</small>
              </div>
            </div>
          );
        })}
      </div>
      <div className="xp-section-title">
        <Glyph name="chevronDown" size={10} /> Recent
      </div>
      <div className="xp-recent">
        {recent.length === 0 && <div className="fv-empty">After you've opened some files, we'll show the most recent ones here.</div>}
        {recent.map((n) => (
          <div key={n.id} className="xp-recent-row" onDoubleClick={() => launchNode(n.id)}>
            <span className="fv-icon">{nodeIcon(n, 16)}</span>
            <span className="xp-recent-name">{n.name}</span>
            <span className="xp-recent-date">{new Date(n.modified).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}</span>
            <span className="xp-recent-loc">{winPaths.display(fs.pathOf(n.parentId!))}</span>
          </div>
        ))}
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
