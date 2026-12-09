import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import { useSetting } from '../../../kernel/settings';
import { openWindow } from '../../../kernel/windows';
import { launchNode } from '../../../kernel/runtime';
import { clipCopy, clipCut, useFileClipboard } from '../../../kernel/clipboard';
import type { FsNode } from '../../../kernel/types';
import { AppIcons, FolderIcon, Glyph, ThumbIcon, fileIconFor, isImageName, SpecialFolderIcons } from '../icons';
import { openMenu, useUi, alertDialog } from '../ui';
import { DND_TYPE, deleteNodes, folderMenu, itemMenu, pasteInto, run, specialDir } from '../fileops';

type Pos = { c: number; r: number };
const SIZES = { small: { w: 72, h: 70, icon: 32 }, medium: { w: 80, h: 96, icon: 48 }, large: { w: 104, h: 124, icon: 72 } } as const;
const RECYCLE = 'sys:recycle';

export function nodeIcon(n: FsNode, size: number) {
  if (n.kind === 'dir') {
    const sp = n.meta.special as string | undefined;
    return sp && SpecialFolderIcons[sp] ? SpecialFolderIcons[sp](size) : FolderIcon(size);
  }
  if (isImageName(n.name) && n.content?.startsWith('data:')) return <ThumbIcon src={n.content} size={size} />;
  return fileIconFor(n.name, size);
}

export default function Desktop() {
  const desktop = specialDir('Desktop');
  const trash = fs.trashDir();
  const children = fs.useDir(desktop?.id);
  const trashCount = fs.useDir(trash?.id).length;
  const [layout, setLayout] = useSetting<Record<string, Pos>>('win.desktopLayout', {});
  const [sizeKey, setSizeKey] = useSetting<keyof typeof SIZES>('win.iconSize', 'medium');
  const [showIcons, setShowIcons] = useSetting('win.showDesktopIcons', true);
  const size = SIZES[sizeKey] ?? SIZES.medium;
  const [selected, setSelected] = useState<string[]>([]);
  const renaming = useUi((s) => s.renamingDesktop);
  const [band, setBand] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const clipMode = useFileClipboard((s) => s.mode);
  const clipIds = useFileClipboard((s) => s.ids);
  const cut = clipMode === 'cut' ? clipIds : [];

  const rows = Math.max(1, Math.floor((innerHeight - 48 - 8) / size.h));

  const items = useMemo(() => {
    const keys = [RECYCLE, ...children.filter((n) => !n.meta.hidden).map((n) => n.id)];
    const used = new Set<string>();
    const out: { key: string; pos: Pos }[] = [];
    const pending: string[] = [];
    for (const k of keys) {
      const p = layout[k];
      if (p && !used.has(`${p.c},${p.r}`) && p.r < rows) {
        used.add(`${p.c},${p.r}`);
        out.push({ key: k, pos: p });
      } else pending.push(k);
    }
    let i = 0;
    for (const k of pending) {
      while (used.has(`${Math.floor(i / rows)},${i % rows}`)) i++;
      const pos = { c: Math.floor(i / rows), r: i % rows };
      used.add(`${pos.c},${pos.r}`);
      out.push({ key: k, pos });
    }
    return out;
  }, [children, layout, rows]);

  // Persist auto-assigned positions so icons don't jump around later.
  useEffect(() => {
    const missing = items.filter((it) => !layout[it.key] || layout[it.key].c !== it.pos.c || layout[it.key].r !== it.pos.r);
    const live = new Set(items.map((i) => i.key));
    const stale = Object.keys(layout).filter((k) => !live.has(k));
    if (missing.length || stale.length) {
      const next: Record<string, Pos> = {};
      for (const it of items) next[it.key] = it.pos;
      setLayout(next);
    }
  }, [items]);

  if (!desktop) return <div className="w11-desktop" />;

  const openItem = (key: string) => {
    if (key === RECYCLE) openWindow('explorer', { nodeId: trash?.id });
    else launchNode(key);
  };

  const startRename = (id: string) => useUi.setState({ renamingDesktop: id });

  const cellFromPoint = (x: number, y: number): Pos => ({
    c: Math.max(0, Math.floor((x - 4) / size.w)),
    r: Math.min(rows - 1, Math.max(0, Math.floor((y - 4) / size.h))),
  });

  const sortBy = (key: 'name' | 'size' | 'type' | 'date') => {
    const nodes = [...children];
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
      if (key === 'size') return fs.sizeOf(a) - fs.sizeOf(b);
      if (key === 'type') return fs.extOf(a.name).localeCompare(fs.extOf(b.name)) || a.name.localeCompare(b.name);
      if (key === 'date') return b.modified - a.modified;
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    });
    const next: Record<string, Pos> = { [RECYCLE]: { c: 0, r: 0 } };
    nodes.forEach((n, i) => (next[n.id] = { c: Math.floor((i + 1) / rows), r: (i + 1) % rows }));
    setLayout(next);
  };

  // ---------------- interactions ----------------
  const onBgPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    rootRef.current?.focus();
    setSelected([]);
    const x0 = e.clientX;
    const y0 = e.clientY;
    const onMove = (ev: PointerEvent) => {
      const b = { x0, y0, x1: ev.clientX, y1: ev.clientY };
      setBand(b);
      const [l, r] = [Math.min(x0, ev.clientX), Math.max(x0, ev.clientX)];
      const [t, bt] = [Math.min(y0, ev.clientY), Math.max(y0, ev.clientY)];
      setSelected(
        items
          .filter(({ pos }) => {
            const ix = 4 + pos.c * size.w;
            const iy = 4 + pos.r * size.h;
            return ix < r && ix + size.w > l && iy < bt && iy + size.h > t;
          })
          .map((i) => i.key),
      );
    };
    const onUp = () => {
      setBand(null);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  const onItemPointerDown = (e: React.PointerEvent, key: string) => {
    rootRef.current?.focus();
    if (e.ctrlKey) setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
    else if (!selected.includes(key)) setSelected([key]);
  };

  const onDragStart = (e: React.DragEvent, key: string) => {
    const ids = (selected.includes(key) ? selected : [key]).filter((k) => k !== RECYCLE);
    if (!selected.includes(key)) setSelected([key]);
    e.dataTransfer.setData(DND_TYPE, JSON.stringify(ids));
    e.dataTransfer.setData('text/x-desktop-anchor', key);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = async (e: React.DragEvent, targetKey?: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTarget(null);
    const raw = e.dataTransfer.getData(DND_TYPE);
    if (!raw) return;
    const ids: string[] = JSON.parse(raw);
    const target = targetKey ? (targetKey === RECYCLE ? null : fs.getNode(targetKey)) : null;
    if (targetKey === RECYCLE) return deleteNodes(ids);
    if (target?.kind === 'dir' && !ids.includes(target.id)) {
      for (const id of ids) await run(() => fs.move(id, target.id));
      return;
    }
    // Dropped on the desktop surface.
    const rect = rootRef.current!.getBoundingClientRect();
    const cell = cellFromPoint(e.clientX - rect.left, e.clientY - rect.top);
    const anchor = e.dataTransfer.getData('text/x-desktop-anchor');
    const next = { ...layout };
    if (anchor && items.find((i) => i.key === anchor)) {
      const a = items.find((i) => i.key === anchor)!.pos;
      for (const id of [anchor, ...ids.filter((k) => k !== anchor)]) {
        const p = items.find((i) => i.key === id)?.pos;
        if (!p) continue;
        next[id] = { c: Math.max(0, cell.c + p.c - a.c), r: Math.min(rows - 1, Math.max(0, cell.r + p.r - a.r)) };
      }
      // Resolve collisions: anything displaced gets re-flowed.
      const taken = new Map<string, string>();
      for (const id of ids) taken.set(`${next[id].c},${next[id].r}`, id);
      for (const k of Object.keys(next)) {
        if (ids.includes(k)) continue;
        if (taken.has(`${next[k].c},${next[k].r}`)) delete next[k];
      }
      setLayout(next);
    } else {
      // From an Explorer window: move into Desktop folder at drop position.
      for (const id of ids) {
        const moved = await run(() => fs.move(id, desktop.id));
        if (moved) next[moved.id] = cell;
      }
      setLayout(next);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (renaming) return;
    const ids = selected.filter((k) => k !== RECYCLE);
    if (e.key === 'Delete') void deleteNodes(ids, e.shiftKey);
    else if (e.key === 'F2' && ids.length === 1) startRename(ids[0]);
    else if (e.key === 'Enter') selected.forEach(openItem);
    else if (e.ctrlKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setSelected(items.map((i) => i.key));
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c' && ids.length) clipCopy(ids);
    else if (e.ctrlKey && e.key.toLowerCase() === 'x' && ids.length) clipCut(ids);
    else if (e.ctrlKey && e.key.toLowerCase() === 'v') void pasteInto(desktop.id);
  };

  const bgMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (e.target !== e.currentTarget) return;
    setSelected([]);
    openMenu(
      e,
      folderMenu(desktop.id, {
        onCreated: (id) => {
          const rect = rootRef.current!.getBoundingClientRect();
          setLayout({ ...layout, [id]: cellFromPoint(e.clientX - rect.left, e.clientY - rect.top) });
          setSelected([id]);
          startRename(id);
        },
        view: [
          { label: 'Large icons', checked: sizeKey === 'large', radio: true, onClick: () => setSizeKey('large') },
          { label: 'Medium icons', checked: sizeKey === 'medium', radio: true, onClick: () => setSizeKey('medium') },
          { label: 'Small icons', checked: sizeKey === 'small', radio: true, onClick: () => setSizeKey('small') },
          { separator: true },
          { label: 'Show desktop icons', checked: showIcons, onClick: () => setShowIcons(!showIcons) },
        ],
        sort: [
          { label: 'Name', onClick: () => sortBy('name') },
          { label: 'Size', onClick: () => sortBy('size') },
          { label: 'Item type', onClick: () => sortBy('type') },
          { label: 'Date modified', onClick: () => sortBy('date') },
        ],
        extra: [
          { separator: true },
          { label: 'Display settings', icon: <Glyph name="display" />, onClick: () => openWindow('settings', { page: 'display' }) },
          { label: 'Personalize', icon: <Glyph name="palette" />, onClick: () => openWindow('settings', { page: 'background' }) },
          { separator: true },
        ],
      }),
    );
  };

  const itemContext = (e: React.MouseEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    const sel = selected.includes(key) ? selected : [key];
    if (!selected.includes(key)) setSelected([key]);
    if (key === RECYCLE) {
      openMenu(e, [
        { label: 'Open', icon: <Glyph name="open" />, onClick: () => openItem(RECYCLE) },
        {
          label: 'Empty Recycle Bin',
          icon: <Glyph name="emptyBin" />,
          disabled: !trashCount,
          onClick: async () => {
            const n = fs.listDir(trash!.id).map((x) => x.id);
            await deleteNodes(n, true);
          },
        },
      ]);
      return;
    }
    const { items: mi, quick } = itemMenu(sel.filter((k) => k !== RECYCLE), { onRename: startRename });
    openMenu(e, mi, quick);
  };

  return (
    <div
      ref={rootRef}
      className="w11-desktop"
      tabIndex={-1}
      onPointerDown={onBgPointerDown}
      onContextMenu={bgMenu}
      onKeyDown={onKeyDown}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DND_TYPE)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }
      }}
      onDrop={(e) => void onDrop(e)}
    >
      {showIcons &&
        items.map(({ key, pos }) => {
          const node = key === RECYCLE ? null : fs.getNode(key);
          if (key !== RECYCLE && !node) return null;
          const name = node ? node.name : 'Recycle Bin';
          const isFolderLike = key === RECYCLE || node?.kind === 'dir';
          return (
            <div
              key={key}
              className={`w11-dicon ${selected.includes(key) ? 'sel' : ''} ${dropTarget === key ? 'drop' : ''} ${cut.includes(key) ? 'cut' : ''}`}
              style={{ left: 4 + pos.c * size.w, top: 4 + pos.r * size.h, width: size.w - 4, minHeight: size.h - 6 }}
              draggable={renaming !== key}
              onDragStart={(e) => onDragStart(e, key)}
              onDragOver={(e) => {
                if (isFolderLike && e.dataTransfer.types.includes(DND_TYPE)) {
                  e.preventDefault();
                  e.stopPropagation();
                  setDropTarget(key);
                }
              }}
              onDragLeave={() => setDropTarget((t) => (t === key ? null : t))}
              onDrop={(e) => (isFolderLike ? void onDrop(e, key) : undefined)}
              onPointerDown={(e) => onItemPointerDown(e, key)}
              onDoubleClick={() => openItem(key)}
              onContextMenu={(e) => itemContext(e, key)}
              title={node ? undefined : 'Recycle Bin'}
            >
              <div className="w11-dicon-img">
                {key === RECYCLE ? (trashCount ? AppIcons.recycleFull(size.icon) : AppIcons.recycle(size.icon)) : nodeIcon(node!, size.icon)}
              </div>
              {renaming === key && node ? (
                <RenameBox
                  node={node}
                  onDone={() => {
                    useUi.setState({ renamingDesktop: null });
                    rootRef.current?.focus();
                  }}
                />
              ) : (
                <div className="w11-dicon-label">{name}</div>
              )}
            </div>
          );
        })}
      {band && (
        <div
          className="w11-band"
          style={{
            left: Math.min(band.x0, band.x1),
            top: Math.min(band.y0, band.y1),
            width: Math.abs(band.x1 - band.x0),
            height: Math.abs(band.y1 - band.y0),
          }}
        />
      )}
    </div>
  );
}

export function RenameBox({ node, onDone, className = 'w11-rename' }: { node: FsNode; onDone: (newName?: string) => void; className?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(node.name);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current!;
    el.focus();
    const dot = node.kind === 'file' ? node.name.lastIndexOf('.') : -1;
    el.setSelectionRange(0, dot > 0 ? dot : node.name.length);
  }, [node]);
  const commit = async (save: boolean) => {
    if (done.current) return;
    done.current = true;
    const v = value.trim();
    if (save && v && v !== node.name) {
      try {
        fs.rename(node.id, v);
      } catch (e) {
        await alertDialog('Rename', (e as Error).message);
      }
    }
    onDone(v);
  };
  return (
    <textarea
      ref={ref}
      className={className}
      value={value}
      rows={1}
      spellCheck={false}
      onChange={(e) => setValue(e.target.value.replace(/\n/g, ''))}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={() => void commit(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          void commit(true);
        }
        if (e.key === 'Escape') void commit(false);
      }}
    />
  );
}
