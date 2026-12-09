import { useEffect, useMemo, useRef, useState } from 'react';
import type { ShellProps } from '../../kernel/types';
import { useSetting } from '../../kernel/settings';
import { getNode, mkdirp, createFile, uniqueName, useVfs } from '../../kernel/vfs';
import { kernelConfig } from '../../kernel/apps';
import { flush } from '../../kernel/sync';
import { notify } from '../../kernel/notifications';
import {
  closeAllWindows,
  closeWindow,
  focusWindow,
  maximizeWindow,
  minimizeAll,
  minimizeWindow,
  openWindow,
  restoreSession,
  restoreWindow,
  setWorkArea,
  snapWindow,
  useWindows,
} from '../../kernel/windows';
import { accentColor, flavor, K } from './flavor';
import { wallpaperCss, type WallpaperSetting } from './wallpapers';
import { closePanels, setOverview, showDialog, togglePanel, toggleOverview, useUi } from './ui';
import TopBar from './shell/TopBar';
import Dock from './shell/Dock';
import Overview from './shell/Overview';
import Desktop from './shell/Desktop';
import WindowFrame, { overviewLayout, TilePreview } from './shell/WindowFrame';
import { CalendarPanel, QuickSettings, type PowerAction } from './shell/Panels';
import { Banners, ContextMenu, Dialogs, Switcher } from './shell/Overlays';
import LockScreen, { BootScreen, StatusScreen } from './shell/LockScreen';
import FileChooser from './shell/FileChooser';
import './gnome.css';

const TOPBAR_H = 32;

function WindowLayer() {
  const windows = useWindows((s) => s.windows);
  const activeId = useWindows((s) => s.activeId);
  const area = useWindows((s) => s.area);
  const overview = useUi((s) => s.overview);
  // Stable order for the overview grid: by creation (array order).
  const layout = useMemo(() => {
    if (overview !== 'windows') return null;
    const box = { x: area.x + 40, y: TOPBAR_H + 76, w: area.w - 80, h: innerHeight - TOPBAR_H - 76 - 48 };
    return overviewLayout(windows, box, area);
  }, [overview, windows, area]);
  return (
    <div className={`gn-windows ov-${overview}`}>
      {windows.map((w) => (
        <WindowFrame key={w.id} win={w} active={w.id === activeId} ov={layout?.get(w.id)} />
      ))}
      <TilePreview />
    </div>
  );
}

function useWallpaper() {
  const [bg] = useSetting<WallpaperSetting | undefined>(K.wallpaper, undefined);
  useVfs((s) => (bg?.type === 'image' ? s.nodes[bg.value]?.modified : 0));
  return wallpaperCss(bg, (id) => getNode(id)?.content ?? null);
}

/** A schematic SVG "screenshot" of the current desktop layout. */
function takeScreenshot() {
  const { windows } = useWindows.getState();
  const W = innerWidth;
  const H = innerHeight;
  const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
  const wins = [...windows]
    .filter((w) => w.state !== 'minimized')
    .sort((a, b) => a.z - b.z)
    .map((w) => {
      const area = useWindows.getState().area;
      const b = w.state === 'maximized' ? area : w;
      return `<g><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12" fill="#fafafa" stroke="#0003"/><rect x="${b.x}" y="${b.y}" width="${b.w}" height="46" rx="12" fill="#ebebeb"/><text x="${b.x + b.w / 2}" y="${b.y + 28}" font-family="sans-serif" font-size="14" font-weight="700" text-anchor="middle" fill="#333">${esc(w.title)}</text></g>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b1440"/><stop offset="1" stop-color="#e95420"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#bg)"/>${wins}<rect width="${W}" height="${TOPBAR_H}" fill="#000"/></svg>`;
  const dir = mkdirp(`${kernelConfig().homePath}/Pictures/Screenshots`);
  const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ').replace(/:/g, '-');
  const node = createFile(dir.id, uniqueName(dir.id, `Screenshot from ${stamp}.svg`, 'linux'), 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))));
  notify('imageviewer', 'Screenshot captured', `Saved to Pictures/Screenshots as “${node.name}”.`);
}

export default function Shell({ onExit, session, firstRun }: ShellProps) {
  const ovOn = useUi((s) => s.overview !== 'off');
  const [phase, setPhase] = useState<'lock' | 'desktop' | 'status' | 'boot' | 'blank'>('lock');
  const [statusText, setStatusText] = useState('');
  const [flash, setFlash] = useState(false);
  const restored = useRef(false);
  const [theme] = useSetting(K.theme, 'light');
  const [accentId] = useSetting(K.accent, flavor().defaultAccent);
  const [brightness] = useSetting(K.brightness, 100);
  const [night] = useSetting(K.nightLight, false);
  const [dockSize] = useSetting(K.dockSize, 48);
  const [dockPos] = useSetting(K.dockPosition, 'left');
  const [autohide] = useSetting(K.dockAutohide, false);
  const panel = useUi((s) => s.panel);
  const overview = useUi((s) => s.overview);
  const wallpaper = useWallpaper();
  const accent = accentColor(accentId);

  // Work area = viewport minus top bar and (non-autohiding) dock.
  useEffect(() => {
    const update = () => {
      const dockW = flavor().dock === 'ubuntu' && !autohide ? dockSize + 16 : 0;
      if (dockPos === 'bottom') setWorkArea({ x: 0, y: TOPBAR_H, w: innerWidth, h: innerHeight - TOPBAR_H - dockW });
      else setWorkArea({ x: dockW, y: TOPBAR_H, w: innerWidth - dockW, h: innerHeight - TOPBAR_H });
    };
    update();
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  }, [dockSize, dockPos, autohide]);

  const unlock = () => {
    setPhase('desktop');
    if (!restored.current) {
      restored.current = true;
      restoreSession(session);
      if (firstRun) {
        setTimeout(() => notify('files', `Welcome to ${flavor().prettyName}`, 'Open “Welcome.txt” on the desktop to get started.'), 900);
      }
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        const kb = (navigator as unknown as { keyboard?: { lock?: (keys?: string[]) => Promise<void> } }).keyboard;
        await kb?.lock?.().catch(() => {});
      }
    } catch {
      /* ignore */
    }
    closePanels();
  };

  const screenshot = () => {
    setFlash(true);
    setTimeout(() => setFlash(false), 350);
    try {
      takeScreenshot();
    } catch {
      /* ignore */
    }
  };

  const endSession = async (a: PowerAction) => {
    closePanels();
    if (a === 'lock') return setPhase('lock');
    if (a === 'suspend') return setPhase('blank');
    const copy: Record<string, [string, string, string]> = {
      logout: ['Log Out', `${kernelConfig().user.displayName} will be logged out.`, 'Log Out'],
      restart: ['Restart', 'The system will restart.', 'Restart'],
      poweroff: ['Power Off', 'The system will power off.', 'Power Off'],
    };
    const [title, msg, btn] = copy[a];
    const r = await showDialog({
      title,
      message: msg,
      buttons: [
        { id: 'cancel', label: 'Cancel' },
        { id: 'ok', label: btn, style: a === 'logout' ? 'suggested' : 'destructive' },
      ],
    });
    if (r.id !== 'ok') return;
    for (const w of [...useWindows.getState().windows]) {
      if (!(await closeWindow(w.id))) return;
    }
    setOverview('off');
    setStatusText(a === 'logout' ? 'Logging out…' : a === 'restart' ? 'Restarting…' : 'Powering off…');
    setPhase('status');
    await flush();
    if (a === 'logout') setTimeout(() => setPhase('lock'), 1200);
    else if (a === 'poweroff') setTimeout(onExit, 1400);
    else
      setTimeout(() => {
        closeAllWindows();
        setPhase('boot');
        setTimeout(() => setPhase('lock'), 2200);
      }, 1400);
  };

  // Close popovers on outside click.
  useEffect(() => {
    if (!panel) return;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('.gn-panel, .gn-menu, .gn-tb-clock, .gn-tb-status')) return;
      closePanels();
    };
    addEventListener('pointerdown', onDown, true);
    return () => removeEventListener('pointerdown', onDown, true);
  }, [panel]);

  // Global shortcuts.
  useEffect(() => {
    if (phase !== 'desktop') return;
    let superAlone = false;
    let swIndex = 0;
    const active = () => {
      const { windows, activeId } = useWindows.getState();
      return windows.find((w) => w.id === activeId && w.state !== 'minimized');
    };
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Meta' || e.key === 'OS') {
        superAlone = true;
        return;
      }
      if (e.metaKey) superAlone = false;
      const k = e.key.toLowerCase();
      if (e.metaKey) {
        const w = active();
        if (k === 'a') toggleOverview('apps');
        else if (k === 's') togglePanel('quick');
        else if (k === 'v' || k === 'm') togglePanel('calendar');
        else if (k === 'e') openWindow('files');
        else if (k === 'l') setPhase('lock');
        else if (k === 'd') minimizeAll();
        else if (k === 'h' && w) minimizeWindow(w.id);
        else if (k === 'arrowup' && w) maximizeWindow(w.id);
        else if (k === 'arrowdown' && w) (w.state === 'maximized' || w.snap ? restoreWindow(w.id) : minimizeWindow(w.id));
        else if (k === 'arrowleft' && w) snapWindow(w.id, 'left');
        else if (k === 'arrowright' && w) snapWindow(w.id, 'right');
        else return;
        e.preventDefault();
        return;
      }
      if (e.ctrlKey && e.altKey && k === 't') {
        e.preventDefault();
        openWindow('terminal');
      } else if (e.ctrlKey && e.altKey && (k === 'delete' || k === 'backspace')) {
        e.preventDefault();
        void endSession('logout');
      } else if (e.ctrlKey && e.shiftKey && k === 'escape') {
        e.preventDefault();
        openWindow('sysmonitor');
      } else if (e.altKey && k === 'f4') {
        e.preventDefault();
        const w = active();
        if (w) void closeWindow(w.id);
      } else if (e.altKey && k === 'f1') {
        e.preventDefault();
        toggleOverview('apps');
      } else if (e.altKey && (k === 'tab' || k === '`')) {
        e.preventDefault();
        swIndex = useUi.getState().switcher ? swIndex + (e.shiftKey ? -1 : 1) : 1;
        if (useWindows.getState().windows.length) useUi.setState({ switcher: { index: swIndex } });
      } else if (e.key === 'PrintScreen') {
        e.preventDefault();
        screenshot();
      } else if (k === 'escape' && (useUi.getState().panel || useUi.getState().switcher)) {
        closePanels();
        useUi.setState({ switcher: null });
      }
    };
    const up = (e: KeyboardEvent) => {
      if ((e.key === 'Meta' || e.key === 'OS') && superAlone) {
        superAlone = false;
        toggleOverview('windows');
      }
      if (e.key === 'Alt' && useUi.getState().switcher) {
        const list = [...useWindows.getState().windows].sort((a, b) => b.z - a.z);
        const idx = useUi.getState().switcher!.index;
        const target = list[((idx % list.length) + list.length) % list.length];
        useUi.setState({ switcher: null });
        if (target) {
          setOverview('off');
          focusWindow(target.id);
        }
      }
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return (
    <div
      className={`gn dock-${dockPos} ${flavor().dock === 'ubuntu' && !autohide ? 'has-dock' : ''} ${ovOn ? 'ov-on' : ''}`}
      data-theme={theme}
      data-flavor={flavor().id}
      style={{ ['--accent' as string]: accent, ['--dock-w' as string]: `${dockSize + 16}px` }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={`gn-wallpaper ${overview !== 'off' ? 'dimmed' : ''}`} style={{ background: wallpaper }} />
      {(phase === 'desktop' || phase === 'lock') && (
        <div className="gn-session" style={{ visibility: phase === 'desktop' ? 'visible' : 'hidden' }}>
          <Desktop />
          <Overview />
          <WindowLayer />
          {flavor().dock === 'ubuntu' && <Dock />}
          <TopBar />
          {panel === 'quick' && <QuickSettings onPower={(a) => void endSession(a)} onFullscreen={() => void toggleFullscreen()} onScreenshot={screenshot} />}
          {panel === 'calendar' && <CalendarPanel />}
          <Banners />
          <FileChooser />
          <Dialogs />
          <ContextMenu />
          <Switcher />
        </div>
      )}
      {phase === 'lock' && <LockScreen wallpaper={wallpaper} onUnlock={unlock} />}
      {phase === 'status' && <StatusScreen text={statusText} />}
      {phase === 'boot' && <BootScreen />}
      {phase === 'blank' && <div className="gn-blank" tabIndex={0} autoFocus onPointerDown={() => setPhase('lock')} onKeyDown={() => setPhase('lock')} />}
      {flash && <div className="gn-flash" />}
      <div className="gn-filter-brightness" style={{ opacity: ((100 - brightness) / 100) * 0.85 }} />
      {night && <div className="gn-filter-night" />}
    </div>
  );
}

