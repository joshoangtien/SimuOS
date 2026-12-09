import { create } from 'zustand';
import type { AppArgs, WindowState } from './types';
import { getApp } from './apps';
import { markSessionDirty } from './sync';

interface WmState {
  windows: WindowState[];
  activeId: string | null;
  zTop: number;
  /** Desktop work area (viewport minus taskbar/panels), set by the shell. */
  area: { x: number; y: number; w: number; h: number };
}

export const useWindows = create<WmState>(() => ({
  windows: [],
  activeId: null,
  zTop: 1,
  area: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight - 48 },
}));

type Guard = () => boolean | Promise<boolean>;
const closeGuards = new Map<string, Guard>();

export function setCloseGuard(winId: string, guard: Guard | null) {
  if (guard) closeGuards.set(winId, guard);
  else closeGuards.delete(winId);
}

const set = useWindows.setState;
const get = useWindows.getState;

function patch(id: string, p: Partial<WindowState>) {
  set((s) => ({ windows: s.windows.map((w) => (w.id === id ? { ...w, ...p } : w)) }));
  markSessionDirty();
}

export function setWorkArea(area: WmState['area']) {
  set({ area });
}

let cascade = 0;

export function openWindow(appId: string, args: AppArgs = {}, opts: Partial<WindowState> = {}): string | null {
  const app = getApp(appId);
  if (!app) return null;
  if (app.singleInstance) {
    const existing = get().windows.find((w) => w.appId === appId);
    if (existing) {
      if (Object.keys(args).length) patch(existing.id, { args: { ...args, _ts: Date.now() } });
      focusWindow(existing.id);
      return existing.id;
    }
  }
  const { area } = get();
  const w = Math.min(opts.w ?? app.defaultSize.w, area.w - 20);
  const h = Math.min(opts.h ?? app.defaultSize.h, area.h - 20);
  const off = (cascade++ % 8) * 28;
  const x = opts.x ?? Math.max(area.x + 10, Math.round(area.x + (area.w - w) / 2 - 100 + off));
  const y = opts.y ?? Math.max(area.y + 10, Math.round(area.y + (area.h - h) / 2 - 60 + off));
  const id = crypto.randomUUID();
  const z = get().zTop + 1;
  const win: WindowState = {
    id,
    appId,
    title: app.name,
    x,
    y,
    w,
    h,
    state: 'normal',
    snap: null,
    z,
    args,
    ...opts,
  };
  win.id = id;
  win.z = z;
  set((s) => ({ windows: [...s.windows, win], activeId: win.state === 'minimized' ? s.activeId : id, zTop: z }));
  markSessionDirty();
  return id;
}

export async function closeWindow(id: string, force = false) {
  const guard = closeGuards.get(id);
  if (guard && !force) {
    focusWindow(id);
    const ok = await guard();
    if (!ok) return false;
  }
  closeGuards.delete(id);
  set((s) => {
    const windows = s.windows.filter((w) => w.id !== id);
    let activeId = s.activeId;
    if (activeId === id) {
      const top = windows.filter((w) => w.state !== 'minimized').sort((a, b) => b.z - a.z)[0];
      activeId = top?.id ?? null;
    }
    return { windows, activeId };
  });
  markSessionDirty();
  return true;
}

export function focusWindow(id: string) {
  const w = get().windows.find((x) => x.id === id);
  if (!w) return;
  const z = get().zTop + 1;
  set((s) => ({
    zTop: z,
    activeId: id,
    windows: s.windows.map((x) =>
      x.id === id ? { ...x, z, state: x.state === 'minimized' ? (x.prevState ?? 'normal') : x.state } : x,
    ),
  }));
  markSessionDirty();
}

export function blurAll() {
  set({ activeId: null });
}

export function minimizeWindow(id: string) {
  const w = get().windows.find((x) => x.id === id);
  if (!w || w.state === 'minimized') return;
  set((s) => {
    const windows = s.windows.map((x) =>
      x.id === id ? { ...x, state: 'minimized' as const, prevState: x.state as 'normal' | 'maximized' } : x,
    );
    const top = windows.filter((x) => x.state !== 'minimized').sort((a, b) => b.z - a.z)[0];
    return { windows, activeId: top?.id ?? null };
  });
  markSessionDirty();
}

/** Taskbar click semantics: focus, or minimize if already active. */
export function toggleFromTaskbar(id: string) {
  const { activeId, windows } = get();
  const w = windows.find((x) => x.id === id);
  if (!w) return;
  if (activeId === id && w.state !== 'minimized') minimizeWindow(id);
  else focusWindow(id);
}

export function maximizeWindow(id: string) {
  const w = get().windows.find((x) => x.id === id);
  if (!w) return;
  patch(id, {
    state: 'maximized',
    snap: null,
    restore: w.state === 'normal' && !w.snap ? { x: w.x, y: w.y, w: w.w, h: w.h } : w.restore,
  });
}

export function restoreWindow(id: string) {
  const w = get().windows.find((x) => x.id === id);
  if (!w) return;
  const r = w.restore ?? { x: w.x, y: w.y, w: w.w, h: w.h };
  patch(id, { state: 'normal', snap: null, ...r, restore: undefined });
}

export function toggleMaximize(id: string) {
  const w = get().windows.find((x) => x.id === id);
  if (!w) return;
  if (w.state === 'maximized' || w.snap) restoreWindow(id);
  else maximizeWindow(id);
}

export function snapWindow(id: string, side: 'left' | 'right') {
  const w = get().windows.find((x) => x.id === id);
  if (!w) return;
  const { area } = get();
  const half = Math.floor(area.w / 2);
  patch(id, {
    state: 'normal',
    snap: side,
    restore: w.state === 'normal' && !w.snap ? { x: w.x, y: w.y, w: w.w, h: w.h } : w.restore,
    x: side === 'left' ? area.x : area.x + half,
    y: area.y,
    w: side === 'left' ? half : area.w - half,
    h: area.h,
  });
}

export function setBounds(id: string, b: Partial<Pick<WindowState, 'x' | 'y' | 'w' | 'h'>>) {
  patch(id, { ...b, snap: null });
}

export function setWindowTitle(id: string, title: string) {
  const w = get().windows.find((x) => x.id === id);
  if (w && w.title !== title) set((s) => ({ windows: s.windows.map((x) => (x.id === id ? { ...x, title } : x)) }));
}

export function setWindowArgs(id: string, args: AppArgs) {
  patch(id, { args });
}

export function minimizeAll() {
  set((s) => ({
    activeId: null,
    windows: s.windows.map((w) =>
      w.state === 'minimized' ? w : { ...w, state: 'minimized', prevState: w.state as 'normal' | 'maximized' },
    ),
  }));
  markSessionDirty();
}

export function closeAllWindows() {
  closeGuards.clear();
  set({ windows: [], activeId: null });
}

/** Serializable snapshot for session restore. */
export function sessionSnapshot() {
  const { windows, activeId } = get();
  return {
    windows: windows.map((w) => ({
      appId: w.appId,
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      state: w.state,
      snap: w.snap,
      restore: w.restore,
      prevState: w.prevState,
      z: w.z,
      args: w.args,
      active: w.id === activeId,
    })),
  };
}

export function restoreSession(session: { windows?: Array<Partial<WindowState> & { active?: boolean }> }) {
  // Idempotent: a remounted shell (e.g. hot reload) must not duplicate restored windows.
  if (get().windows.length) return;
  const list = [...(session.windows ?? [])].sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  let activeId: string | null = null;
  for (const w of list) {
    if (!w.appId || !getApp(w.appId)) continue;
    const { active, ...rest } = w;
    const id = openWindow(w.appId, w.args ?? {}, rest as Partial<WindowState>);
    if (id && active && w.state !== 'minimized') activeId = id;
  }
  set({ activeId });
}
