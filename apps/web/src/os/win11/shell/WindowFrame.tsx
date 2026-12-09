import { memo, useEffect, useRef, useState, type PointerEvent as RPE } from 'react';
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
import { Glyph } from '../icons';
import { openMenu } from '../ui';
import { TitlebarSlot } from './titlebarSlot';

type Snap = 'left' | 'right' | 'max' | null;
export const useSnapPreview = create<{ snap: Snap }>(() => ({ snap: null }));

const TASKBAR_H = 48;

function SnapFlyout({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <div className="w11-snapfly" onPointerLeave={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <div className="w11-snapfly-row">
        <div className="w11-snapfly-layout two">
          <button onClick={() => (snapWindow(id, 'left'), onClose())} />
          <button onClick={() => (snapWindow(id, 'right'), onClose())} />
        </div>
        <div className="w11-snapfly-layout one">
          <button onClick={() => (maximizeWindow(id), onClose())} />
        </div>
      </div>
    </div>
  );
}

function WindowFrame({ win, active }: { win: WindowState; active: boolean }) {
  const app = getApp(win.appId)!;
  const area = useWindows((s) => s.area);
  const ref = useRef<HTMLDivElement>(null);
  const [anim, setAnim] = useState<'open' | null>('open');
  const [flyout, setFlyout] = useState(false);
  const flyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dragging = useRef(false);
  const [interacting, setInteracting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setAnim(null), 220);
    return () => clearTimeout(t);
  }, []);

  const [tabSlot, setTabSlot] = useState<HTMLElement | null>(null);
  const maximized = win.state === 'maximized';
  const minimized = win.state === 'minimized';
  const min = app.minSize ?? { w: 320, h: 200 };

  const style = maximized
    ? { left: area.x, top: area.y, width: area.w, height: area.h, zIndex: win.z }
    : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z };

  // ---------------- drag (move) ----------------
  const onTitleDown = (e: RPE) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, [data-nodrag]')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const node = ref.current!;
    let { x, y, w } = win;
    let moved = false;
    let wasMax = maximized || !!win.snap;
    const restoreSize = win.restore;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      if (!moved) {
        moved = true;
        dragging.current = true;
        setInteracting(true);
        if (wasMax) {
          // Pop out of maximize/snap, keeping the cursor at the same relative spot.
          const rw = restoreSize?.w ?? win.w;
          const rel = (startX - (maximized ? area.x : win.x)) / (maximized ? area.w : win.w);
          w = rw;
          x = Math.round(startX - rw * rel);
          y = startY - 14;
          restoreWindow(win.id);
          setBounds(win.id, { x, y });
          wasMax = false;
        }
      }
      const nx = x + dx;
      const ny = Math.max(area.y, y + dy);
      node.style.left = `${nx}px`;
      node.style.top = `${ny}px`;
      const snap: Snap =
        ev.clientY <= area.y + 2 ? 'max' : ev.clientX <= 2 ? 'left' : ev.clientX >= innerWidth - 3 ? 'right' : null;
      if (useSnapPreview.getState().snap !== snap) useSnapPreview.setState({ snap });
    };
    const onUp = (ev: PointerEvent) => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      dragging.current = false;
      setInteracting(false);
      const snap = useSnapPreview.getState().snap;
      useSnapPreview.setState({ snap: null });
      if (!moved) return;
      const nx = x + ev.clientX - startX;
      const ny = Math.min(Math.max(area.y, y + ev.clientY - startY), area.y + area.h - 40);
      setBounds(win.id, { x: Math.round(nx), y: Math.round(ny), w });
      if (snap === 'max') maximizeWindow(win.id);
      else if (snap) snapWindow(win.id, snap);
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
      if (dir.includes('s')) b.h = Math.max(min.h, Math.min(b0.h + dy, innerHeight - TASKBAR_H - b0.y));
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

  const titleMenu = (e: { clientX: number; clientY: number; preventDefault?: () => void }) => {
    e.preventDefault?.();
    openMenu(e, [
      { label: 'Restore', icon: <Glyph name="restore" />, disabled: win.state === 'normal' && !win.snap, onClick: () => restoreWindow(win.id) },
      { label: 'Minimize', icon: <Glyph name="min" />, onClick: () => minimizeWindow(win.id) },
      { label: 'Maximize', icon: <Glyph name="max" />, disabled: maximized, onClick: () => maximizeWindow(win.id) },
      { separator: true },
      { label: 'Close', icon: <Glyph name="close" />, shortcut: 'Alt+F4', onClick: () => void closeWindow(win.id) },
    ]);
  };

  const Comp = app.component;


  return (
    <div
      ref={ref}
      className={[
        'w11-window',
        `app-${win.appId}`,
        active ? 'active' : '',
        maximized ? 'maximized' : '',
        win.snap ? 'snapped' : '',
        minimized ? 'minimized' : '',
        anim === 'open' ? 'anim-open' : '',
        interacting ? 'interacting' : '',
      ].join(' ')}
      style={style}
      onPointerDownCapture={() => !active && focusWindow(win.id)}
      aria-hidden={minimized}
    >
      <div
        className={`w11-titlebar ${app.tabbedTitlebar ? 'tabbed' : ''}`}
        onPointerDown={onTitleDown}
        onDoubleClick={(e) => !(e.target as HTMLElement).closest('button, [data-nodrag]') && toggleMaximize(win.id)}
        onContextMenu={titleMenu}
      >
        {app.tabbedTitlebar ? (
          <div className="w11-titlebar-tabs" ref={setTabSlot} />
        ) : (
          <>
            <span className="w11-titlebar-icon" onDoubleClick={() => void closeWindow(win.id)}>
              {app.icon(16)}
            </span>
            <span className="w11-titlebar-text">{win.title}</span>
          </>
        )}
        <div className="w11-captions">
          <button className="cap" title="Minimize" onClick={() => minimizeWindow(win.id)}>
            <Glyph name="min" size={10} weight={1} />
          </button>
          <button
            className="cap"
            title={maximized ? 'Restore Down' : 'Maximize'}
            onClick={() => toggleMaximize(win.id)}
            onPointerEnter={() => (flyTimer.current = setTimeout(() => setFlyout(true), 600))}
            onPointerLeave={() => clearTimeout(flyTimer.current)}
          >
            <Glyph name={maximized || win.snap ? 'restore' : 'max'} size={10} weight={1} />
          </button>
          <button className="cap close" title="Close" onClick={() => void closeWindow(win.id)}>
            <Glyph name="chromeClose" size={10} weight={1} />
          </button>
          {flyout && <SnapFlyout id={win.id} onClose={() => setFlyout(false)} />}
        </div>
      </div>
      <div className="w11-window-body">
        <TitlebarSlot.Provider value={tabSlot}>
          <Comp win={win} args={win.args ?? {}} />
        </TitlebarSlot.Provider>
      </div>
      {!maximized &&
        ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => (
          <div key={d} className={`w11-rs w11-rs-${d}`} onPointerDown={onResizeDown(d)} />
        ))}
    </div>
  );
}

export default memo(WindowFrame);

export function SnapPreview() {
  const snap = useSnapPreview((s) => s.snap);
  const area = useWindows((s) => s.area);
  if (!snap) return null;
  const half = area.w / 2;
  const r =
    snap === 'max'
      ? { left: area.x, top: area.y, width: area.w, height: area.h }
      : { left: snap === 'left' ? area.x : area.x + half, top: area.y, width: half, height: area.h };
  return <div className="w11-snap-preview" style={{ left: r.left + 6, top: r.top + 6, width: r.width - 12, height: r.height - 12 }} />;
}
