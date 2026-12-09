import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import type { WindowState } from '../../../kernel/types';
import { getApp } from '../../../kernel/apps';
import {
  closeWindow,
  focusWindow,
  maximizeWindow,
  minimizeWindow,
  restoreWindow,
  setBounds,
  snapWindow,
  toggleMaximize,
  useWindows,
} from '../../../kernel/windows';
import { Sym } from '../icons';
import { openMenu, setOverview } from '../ui';

// ---------------------------------------------------------------- headerbar slots
interface Slots {
  start: HTMLElement | null;
  end: HTMLElement | null;
  title: HTMLElement | null;
}
const SlotCtx = createContext<Slots>({ start: null, end: null, title: null });

/** Widgets placed at the start (left) of the window's headerbar. */
export function HeaderStart({ children }: { children: ReactNode }) {
  const s = useContext(SlotCtx).start;
  return s ? createPortal(children, s) : null;
}
/** Widgets placed at the end (right) of the headerbar, before the window buttons. */
export function HeaderEnd({ children }: { children: ReactNode }) {
  const s = useContext(SlotCtx).end;
  return s ? createPortal(children, s) : null;
}
/** Replaces the default centered title. */
export function HeaderTitle({ children }: { children: ReactNode }) {
  const s = useContext(SlotCtx).title;
  return s ? createPortal(children, s) : null;
}

// ---------------------------------------------------------------- tiling preview
type Tile = 'left' | 'right' | 'max' | null;
export const useTilePreview = create<{ tile: Tile }>(() => ({ tile: null }));

export interface OverviewSlot {
  x: number;
  y: number;
  scale: number;
}

function WindowFrame({ win, active, ov, flat }: { win: WindowState; active: boolean; ov?: OverviewSlot; flat?: boolean }) {
  const app = getApp(win.appId)!;
  const area = useWindows((s) => s.area);
  const ref = useRef<HTMLDivElement>(null);
  const [anim, setAnim] = useState(true);
  const [interacting, setInteracting] = useState(false);
  const [slots, setSlots] = useState<Slots>({ start: null, end: null, title: null });
  const [hasTitle, setHasTitle] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);
  // Stable callback refs: a new inline ref each render would bounce null/el and loop.
  const slotRef = useMemo(() => {
    const make = (k: keyof Slots) => (el: HTMLDivElement | null) => {
      if (k === 'title') titleRef.current = el;
      if (el) setSlots((s) => (s[k] === el ? s : { ...s, [k]: el }));
    };
    return { start: make('start'), end: make('end'), title: make('title') };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setAnim(false), 260);
    return () => clearTimeout(t);
  }, []);

  // Hide the default title when an app portals its own.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const mo = new MutationObserver(() => setHasTitle(el.childElementCount > 0));
    mo.observe(el, { childList: true });
    setHasTitle(el.childElementCount > 0);
    return () => mo.disconnect();
  }, [slots.title]);

  const maximized = win.state === 'maximized';
  const minimized = win.state === 'minimized';
  const min = app.minSize ?? { w: 320, h: 200 };
  const inOverview = !!ov;

  const box = maximized ? { x: area.x, y: area.y, w: area.w, h: area.h } : { x: win.x, y: win.y, w: win.w, h: win.h };
  const style: React.CSSProperties = { left: box.x, top: box.y, width: box.w, height: box.h, zIndex: win.z };
  if (ov) {
    // Scale the real window into its overview slot (live content, like GNOME).
    style.transform = `translate(${ov.x - box.x}px, ${ov.y - box.y}px) scale(${ov.scale})`;
  }

  // ---------------- move ----------------
  const onTitleDown = (e: RPE) => {
    if (inOverview || e.button !== 0 || (e.target as HTMLElement).closest('button, input, a, .gn-hb-nodrag')) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const node = ref.current!;
    let { x, y, w } = win;
    let moved = false;
    let wasTiled = maximized || !!win.snap;
    const restoreSize = win.restore;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) {
        moved = true;
        setInteracting(true);
        if (wasTiled) {
          const rw = restoreSize?.w ?? win.w;
          const rel = (sx - box.x) / box.w;
          w = rw;
          x = Math.round(sx - rw * rel);
          y = Math.max(area.y, sy - 20);
          restoreWindow(win.id);
          setBounds(win.id, { x, y });
          wasTiled = false;
        }
      }
      node.style.left = `${x + dx}px`;
      node.style.top = `${Math.max(area.y, y + dy)}px`;
      const tile: Tile = ev.clientY <= area.y + 2 ? 'max' : ev.clientX <= 2 ? 'left' : ev.clientX >= innerWidth - 3 ? 'right' : null;
      if (useTilePreview.getState().tile !== tile) useTilePreview.setState({ tile });
    };
    const onUp = (ev: PointerEvent) => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      setInteracting(false);
      const tile = useTilePreview.getState().tile;
      useTilePreview.setState({ tile: null });
      if (!moved) return;
      const ny = Math.min(Math.max(area.y, y + ev.clientY - sy), area.y + area.h - 40);
      setBounds(win.id, { x: Math.round(x + ev.clientX - sx), y: Math.round(ny), w });
      if (tile === 'max') maximizeWindow(win.id);
      else if (tile) snapWindow(win.id, tile);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  // ---------------- resize ----------------
  const onResizeDown = (dir: string) => (e: RPE) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    focusWindow(win.id);
    const sx = e.clientX;
    const sy = e.clientY;
    const b0 = { x: win.x, y: win.y, w: win.w, h: win.h };
    const node = ref.current!;
    let b = { ...b0 };
    setInteracting(true);
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      b = { ...b0 };
      if (dir.includes('e')) b.w = Math.max(min.w, b0.w + dx);
      if (dir.includes('s')) b.h = Math.max(min.h, Math.min(b0.h + dy, area.y + area.h - b0.y));
      if (dir.includes('w')) {
        b.w = Math.max(min.w, b0.w - dx);
        b.x = b0.x + b0.w - b.w;
      }
      if (dir.includes('n')) {
        b.h = Math.max(min.h, b0.h - dy);
        b.y = Math.max(area.y, b0.y + b0.h - b.h);
        b.h = b0.y + b0.h - b.y;
      }
      Object.assign(node.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      setInteracting(false);
      setBounds(win.id, b);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  };

  const windowMenu = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    e.preventDefault();
    openMenu(e, [
      { label: 'Minimize', onClick: () => minimizeWindow(win.id) },
      maximized || win.snap ? { label: 'Unmaximize', onClick: () => restoreWindow(win.id) } : { label: 'Maximize', onClick: () => maximizeWindow(win.id) },
      { separator: true },
      { label: 'Tile Left', shortcut: 'Super+←', onClick: () => snapWindow(win.id, 'left') },
      { label: 'Tile Right', shortcut: 'Super+→', onClick: () => snapWindow(win.id, 'right') },
      { separator: true },
      { label: 'Close', shortcut: 'Alt+F4', onClick: () => void closeWindow(win.id) },
    ]);
  };

  const Comp = app.component;

  return (
    <div
      ref={ref}
      className={[
        'gn-window',
        `app-${win.appId}`,
        active && !inOverview ? 'active' : '',
        maximized ? 'maximized' : '',
        win.snap ? `tiled tiled-${win.snap}` : '',
        minimized && !inOverview ? 'minimized' : '',
        anim ? 'anim-open' : '',
        interacting ? 'interacting' : '',
        inOverview ? 'in-overview' : '',
        flat ? 'flat' : '',
      ].join(' ')}
      style={style}
      onPointerDownCapture={() => !active && !inOverview && focusWindow(win.id)}
      aria-hidden={minimized && !inOverview}
    >
      <SlotCtx.Provider value={slots}>
        <div className="gn-headerbar" onPointerDown={onTitleDown} onDoubleClick={(e) => !(e.target as HTMLElement).closest('button, input, .gn-hb-nodrag') && toggleMaximize(win.id)} onContextMenu={windowMenu}>
          <div className="gn-hb-start" ref={slotRef.start} />
          <div className="gn-hb-title">
            {!hasTitle && <span className="gn-hb-title-text">{win.title}</span>}
            <div className="gn-hb-title-slot" ref={slotRef.title} />
          </div>
          <div className="gn-hb-end" ref={slotRef.end} />
          <div className="gn-wbuttons">
            <button className="gn-wbtn" title="Minimize" onClick={() => minimizeWindow(win.id)}>
              <Sym name="min" size={14} weight={1.6} />
            </button>
            <button className="gn-wbtn" title={maximized || win.snap ? 'Unmaximize' : 'Maximize'} onClick={() => toggleMaximize(win.id)}>
              <Sym name={maximized || win.snap ? 'restore' : 'max'} size={14} weight={1.5} />
            </button>
            <button className="gn-wbtn close" title="Close" onClick={() => void closeWindow(win.id)}>
              <Sym name="close" size={12} weight={1.7} />
            </button>
          </div>
        </div>
        <div className="gn-window-body">
          <Comp win={win} args={win.args ?? {}} />
        </div>
      </SlotCtx.Provider>
      {!maximized &&
        !inOverview &&
        ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => <div key={d} className={`gn-rs gn-rs-${d}`} onPointerDown={onResizeDown(d)} />)}
      {inOverview && (
        <div
          className="gn-ov-catch"
          onClick={() => {
            focusWindow(win.id);
            setOverview('off');
          }}
        >
          <button
            className="gn-ov-close"
            style={{ transform: `scale(${1 / ov.scale})` }}
            onClick={(e) => {
              e.stopPropagation();
              void closeWindow(win.id);
            }}
          >
            <Sym name="close" size={14} weight={2} />
          </button>
          <div className="gn-ov-label" style={{ transform: `translateX(-50%) scale(${1 / ov.scale})` }}>
            {win.title}
          </div>
          <div className="gn-ov-icon" style={{ transform: `translateX(-50%) scale(${1 / ov.scale})` }}>
            {app.icon(48)}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(WindowFrame);

export function TilePreview() {
  const tile = useTilePreview((s) => s.tile);
  const area = useWindows((s) => s.area);
  if (!tile) return null;
  const half = area.w / 2;
  const r =
    tile === 'max'
      ? { left: area.x, top: area.y, width: area.w, height: area.h }
      : { left: tile === 'left' ? area.x : area.x + half, top: area.y, width: half, height: area.h };
  return <div className="gn-tile-preview" style={{ left: r.left + 8, top: r.top + 8, width: r.width - 16, height: r.height - 16 }} />;
}

/** Lays windows out in a grid inside a box (GNOME-like overview). */
export function overviewLayout(wins: WindowState[], box: { x: number; y: number; w: number; h: number }, area: { x: number; y: number; w: number; h: number }) {
  const out = new Map<string, OverviewSlot>();
  const n = wins.length;
  if (!n) return out;
  const ratio = box.w / box.h;
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * ratio * 0.8))));
  const rows = Math.ceil(n / cols);
  const gap = 36;
  const cellW = (box.w - gap * (cols - 1)) / cols;
  const cellH = (box.h - gap * (rows - 1)) / rows;
  // Keep a stable order (by creation/z) so windows don't jump around.
  wins.forEach((w, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = r === rows - 1 ? n - r * cols : cols;
    const ww = w.state === 'maximized' ? area.w : w.w;
    const wh = w.state === 'maximized' ? area.h : w.h;
    const scale = Math.min(1, (cellW - 10) / ww, (cellH - 34) / wh);
    const rowW = inRow * cellW + (inRow - 1) * gap;
    const rowX = box.x + (box.w - rowW) / 2;
    const cx = rowX + c * (cellW + gap) + cellW / 2;
    const cy = box.y + r * (cellH + gap) + (cellH - 24) / 2;
    out.set(w.id, { x: cx - (ww * scale) / 2, y: cy - (wh * scale) / 2, scale });
  });
  return out;
}
