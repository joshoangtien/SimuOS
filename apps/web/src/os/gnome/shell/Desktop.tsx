import { useEffect, useMemo, useRef, useState } from 'react';
import * as fs from '../../../kernel/vfs';
import { useSetting } from '../../../kernel/settings';
import { openWindow, useWindows } from '../../../kernel/windows';
import { launchNode } from '../../../kernel/runtime';
import { clipCopy, clipCut, useFileClipboard } from '../../../kernel/clipboard';
import { FolderIcon, NodeIcon } from '../icons';
import { K } from '../flavor';
import { openMenu, useUi } from '../ui';
import { DND_TYPE, deletePermanently, folderMenu, homeDir, itemMenu, pasteInto, renamePrompt, run, showProperties, trashNodes, xdgDir } from '../fileops';

type Pos = { c: number; r: number };
const SIZES = { small: { w: 84, h: 84, icon: 40 }, normal: { w: 100, h: 104, icon: 56 }, large: { w: 124, h: 132, icon: 80 } } as const;
const HOME = 'sys:home';

export default function Desktop() {
  const desktop = xdgDir('Desktop');
  const children = fs.useDir(desktop?.id);
  const area = useWindows((s) => s.area);
  const [layout, setLayout] = useSetting<Record<string, Pos>>(K.desktopLayout, {});
  const [sizeKey] = useSetting<keyof typeof SIZES>(K.desktopIconSize, 'normal');
  const [show] = useSetting(K.desktopIcons, true);
  const [showHidden] = useSetting(K.showHidden, false);
  const size = SIZES[sizeKey] ?? SIZES.normal;
  const [selected, setSelected] = useState<string[]>([]);
  const [band, setBand] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const clip = useFileClipboard();
  const cut = clip.mode === 'cut' ? clip.ids : [];

  const ox = area.x + 8;
  const oy = area.y + 8;
  const rows = Math.max(1, Math.floor((area.h - 16) / size.h));

  const items = useMemo(() => {
    const keys = [HOME, ...children.filter((n) => showHidden || !n.name.startsWith('.')).map((n) => n.id)];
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
  }, [children, layout, rows, showHidden]);

  useEffect(() => {
    const changed = items.some((it) => !layout[it.key] || layout[it.key].c !== it.pos.c || layout[it.key].r !== it.pos.r);
    const live = new Set(items.map((i) => i.key));
    const stale = Object.keys(layout).some((k) => !live.has(k));
    if (changed || stale) {
      const next: Record<string, Pos> = {};
      for (const it of items) next[it.key] = it.pos;
      setLayout(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  if (!desktop || !show) {
    return (
      <div
        className="gn-desktop"
        onContextMenu={(e) => {
          e.preventDefault();
          if (desktop) openMenu(e, bgMenu(desktop.id));
        }}
      />
    );
  }

  const nodeIds = (keys: string[]) => keys.filter((k) => k !== HOME);
  const openItem = (key: string) => (key === HOME ? openWindow('files', { nodeId: homeDir().id }) : launchNode(key));
  const cellFromPoint = (x: number, y: number): Pos => ({
    c: Math.max(0, Math.floor((x - ox) / size.w)),
    r: Math.min(rows - 1, Math.max(0, Math.floor((y - oy) / size.h))),
  });

  function bgMenu(dirId: string) {
    return folderMenu(dirId, {
      onCreated: (id) => setSelected([id]),
      selectAll: () => setSelected(items.map((i) => i.key)),
      extra: [
        { separator: true },
        { label: 'Show Desktop in Files', onClick: () => openWindow('files', { nodeId: dirId }) },
        { label: 'Change Background…', onClick: () => openWindow('settings', { page: 'appearance' }) },
        { label: 'Desktop Icons Settings', onClick: () => openWindow('settings', { page: 'desktop' }) },
        { label: 'Display Settings', onClick: () => openWindow('settings', { page: 'displays' }) },
        { separator: true },
        {
          label: 'Arrange Icons',
          submenu: (['name', 'modified', 'size'] as const).map((k) => ({
            label: `By ${k[0].toUpperCase() + k.slice(1)}`,
            onClick: () => arrange(k),
          })),
        },
      ],
    });
  }

  function arrange(key: 'name' | 'modified' | 'size') {
    const nodes = [...children].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
      if (key === 'size') return fs.sizeOf(b) - fs.sizeOf(a);
      if (key === 'modified') return b.modified - a.modified;
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    });
    const next: Record<string, Pos> = { [HOME]: { c: 0, r: 0 } };
    nodes.forEach((n, i) => (next[n.id] = { c: Math.floor((i + 1) / rows), r: (i + 1) % rows }));
    setLayout(next);
  }

  const onBgDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    rootRef.current?.focus();
    setSelected([]);
    const x0 = e.clientX;
    const y0 = e.clientY;
    const onMove = (ev: PointerEvent) => {
      setBand({ x0, y0, x1: ev.clientX, y1: ev.clientY });
      const [l, r] = [Math.min(x0, ev.clientX), Math.max(x0, ev.clientX)];
      const [t, b] = [Math.min(y0, ev.clientY), Math.max(y0, ev.clientY)];
      setSelected(
        items
          .filter(({ pos }) => {
            const ix = ox + pos.c * size.w;
            const iy = oy + pos.r * size.h;
            return ix < r && ix + size.w > l && iy < b && iy + size.h > t;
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

  const onItemDown = (e: React.PointerEvent, key: string) => {
    rootRef.current?.focus();
    if (e.ctrlKey) setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
    else if (!selected.includes(key)) setSelected([key]);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const ids = nodeIds(selected);
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === 'a') {
      e.preventDefault();
      setSelected(items.map((i) => i.key));
    } else if (e.ctrlKey && k === 'c' && ids.length) clipCopy(ids);
    else if (e.ctrlKey && k === 'x' && ids.length) clipCut(ids);
    else if (e.ctrlKey && k === 'v') void pasteInto(desktop.id).then((n) => n.length && setSelected(n));
    else if (e.key === 'Delete' && ids.length) void (e.shiftKey ? deletePermanently(ids) : trashNodes(ids));
    else if (e.key === 'F2' && ids.length === 1) void renamePrompt(ids[0]);
    else if (e.key === 'Enter' && e.altKey && ids.length === 1) showProperties(ids[0]);
    else if (e.key === 'Enter') selected.forEach(openItem);
  };

  return (
    <div
      ref={rootRef}
      className="gn-desktop"
      tabIndex={-1}
      onPointerDown={onBgDown}
      onKeyDown={onKey}
      onContextMenu={(e) => {
        e.preventDefault();
        if (e.target === e.currentTarget) {
          setSelected([]);
          openMenu(e, bgMenu(desktop.id));
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DND_TYPE)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        const ids = JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]') as string[];
        const cell = cellFromPoint(e.clientX, e.clientY);
        const local = ids.filter((id) => fs.getNode(id)?.parentId === desktop.id || id === HOME);
        const next = { ...layout };
        if (local.length) {
          const origin = layout[local[0]] ?? cell;
          for (const id of local) {
            const p = layout[id] ?? origin;
            next[id] = { c: Math.max(0, p.c + cell.c - origin.c), r: Math.min(rows - 1, Math.max(0, p.r + cell.r - origin.r)) };
          }
        }
        const moved: string[] = [];
        for (const id of ids.filter((x) => !local.includes(x))) {
          const n = fs.getNode(id);
          if (!n) continue;
          try {
            moved.push((e.ctrlKey ? fs.copy(id, desktop.id) : fs.move(id, desktop.id)).id);
          } catch (err) {
            void run(() => {
              throw err;
            });
          }
        }
        moved.forEach((id, i) => (next[id] = { c: cell.c, r: Math.min(rows - 1, cell.r + i) }));
        setLayout(next);
      }}
    >
      {items.map(({ key, pos }) => {
        const node = key === HOME ? null : fs.getNode(key);
        if (key !== HOME && !node) return null;
        const label = key === HOME ? 'Home' : node!.name;
        const isDir = key === HOME || node!.kind === 'dir';
        return (
          <div
            key={key}
            className={`gn-dicon ${selected.includes(key) ? 'sel' : ''} ${cut.includes(key) ? 'cut' : ''} ${dropTarget === key ? 'drop' : ''}`}
            style={{ left: ox + pos.c * size.w, top: oy + pos.r * size.h, width: size.w, height: size.h }}
            draggable
            onPointerDown={(e) => onItemDown(e, key)}
            onDoubleClick={() => openItem(key)}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const sel = selected.includes(key) ? selected : [key];
              if (!selected.includes(key)) setSelected([key]);
              if (key === HOME && sel.length === 1)
                openMenu(e, [
                  { label: 'Open', onClick: () => openItem(HOME) },
                  { label: 'Open in Terminal', onClick: () => openWindow('terminal', { cwd: fs.pathOf(homeDir().id) }) },
                  { label: 'Properties', onClick: () => showProperties(homeDir().id) },
                ]);
              else openMenu(e, itemMenu(nodeIds(sel)));
            }}
            onDragStart={(e) => {
              const sel = selected.includes(key) ? selected : [key];
              e.dataTransfer.setData(DND_TYPE, JSON.stringify(sel.map((k) => (k === HOME ? HOME : k))));
              e.dataTransfer.effectAllowed = 'copyMove';
              useUi.setState({ dragging: true });
            }}
            onDragEnd={() => useUi.setState({ dragging: false })}
            onDragOver={(e) => {
              if (isDir && e.dataTransfer.types.includes(DND_TYPE) && !selected.includes(key)) {
                e.preventDefault();
                e.stopPropagation();
                setDropTarget(key);
              }
            }}
            onDragLeave={() => setDropTarget((d) => (d === key ? null : d))}
            onDrop={(e) => {
              if (!isDir) return;
              e.preventDefault();
              e.stopPropagation();
              setDropTarget(null);
              const target = key === HOME ? homeDir().id : key;
              const ids = (JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]') as string[]).filter((id) => id !== HOME && id !== target);
              for (const id of ids) void run(() => (e.ctrlKey ? fs.copy(id, target) : fs.move(id, target)));
            }}
          >
            <span className="gn-dicon-img">{key === HOME ? <FolderIcon size={size.icon} special="home" /> : <NodeIcon node={node!} size={size.icon} />}</span>
            <span className="gn-dicon-label">{label}</span>
          </div>
        );
      })}
      {band && (
        <div
          className="gn-band"
          style={{ left: Math.min(band.x0, band.x1), top: Math.min(band.y0, band.y1), width: Math.abs(band.x1 - band.x0), height: Math.abs(band.y1 - band.y0) }}
        />
      )}
    </div>
  );
}
