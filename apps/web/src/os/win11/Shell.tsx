import { useEffect, useRef, useState } from 'react';
import type { ShellProps } from '../../kernel/types';
import { useSetting } from '../../kernel/settings';
import { getNode, useVfs } from '../../kernel/vfs';
import { getApp } from '../../kernel/apps';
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
import { wallpaperCss } from './wallpapers';
import { closePanels, togglePanel, useUi } from './ui';
import Desktop from './shell/Desktop';
import Taskbar from './shell/Taskbar';
import StartMenu, { type PowerAction } from './shell/StartMenu';
import { NotificationCenter, QuickSettings } from './shell/Panels';
import WindowFrame, { SnapPreview } from './shell/WindowFrame';
import ContextMenu from './shell/ContextMenu';
import { Dialogs, Toasts } from './shell/Overlays';
import LockScreen, { BootScreen, StatusScreen } from './shell/LockScreen';
import FileDialog from './shell/FileDialog';
import './win11.css';

function WindowLayer() {
  const windows = useWindows((s) => s.windows);
  const activeId = useWindows((s) => s.activeId);
  return (
    <div className="w11-windows">
      {windows.map((w) => (
        <WindowFrame key={w.id} win={w} active={w.id === activeId} />
      ))}
      <SnapPreview />
    </div>
  );
}

function AltTab() {
  const at = useUi((s) => s.altTab);
  const windows = useWindows((s) => s.windows);
  if (!at) return null;
  const list = [...windows].sort((a, b) => b.z - a.z);
  return (
    <div className="w11-alttab acrylic">
      {list.map((w, i) => (
        <div key={w.id} className={`w11-alttab-item ${i === at.index % list.length ? 'sel' : ''}`}>
          <div className="w11-alttab-title">
            {getApp(w.appId)?.icon(16)} <span>{w.title}</span>
          </div>
          <div className="w11-alttab-thumb">{getApp(w.appId)?.icon(48)}</div>
        </div>
      ))}
    </div>
  );
}

function useWallpaper() {
  const [bg] = useSetting<{ type: string; value: string } | undefined>('win.wallpaper', undefined);
  // Re-resolve when the referenced image changes.
  useVfs((s) => (bg?.type === 'image' ? s.nodes[bg.value]?.modified : 0));
  return wallpaperCss(bg, (id) => getNode(id)?.content ?? null);
}

export default function Shell({ onExit, session, firstRun }: ShellProps) {
  const [phase, setPhase] = useState<'lock' | 'desktop' | 'status' | 'boot' | 'sleep'>('lock');
  const [statusText, setStatusText] = useState('');
  const restored = useRef(false);
  const [theme] = useSetting('win.theme', 'light');
  const [accent] = useSetting('win.accent', '#0067c0');
  const [transparency] = useSetting('win.transparency', true);
  const [brightness] = useSetting('win.brightness', 100);
  const [night] = useSetting('win.nightLight', false);
  const panel = useUi((s) => s.panel);
  const wallpaper = useWallpaper();

  // Work area = viewport minus taskbar.
  useEffect(() => {
    const update = () => setWorkArea({ x: 0, y: 0, w: innerWidth, h: innerHeight - 48 });
    update();
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  }, []);

  const unlock = () => {
    setPhase('desktop');
    if (!restored.current) {
      restored.current = true;
      restoreSession(session);
      if (firstRun) {
        setTimeout(() => notify('explorer', 'Welcome to Windows 11', 'Open "Welcome.txt" on your desktop to get started.'), 800);
      }
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
        // Capture system keys (Windows key, Alt+Tab, Alt+F4…) where supported.
        const kb = (navigator as unknown as { keyboard?: { lock?: (keys?: string[]) => Promise<void> } }).keyboard;
        await kb?.lock?.().catch(() => {});
      }
    } catch {
      /* ignore */
    }
  };

  const power = async (a: PowerAction) => {
    closePanels();
    if (a === 'lock') return setPhase('lock');
    if (a === 'sleep') return setPhase('sleep');
    // Ask unsaved apps first.
    for (const w of [...useWindows.getState().windows]) {
      const ok = await closeWindow(w.id);
      if (!ok) return;
    }
    if (a === 'signout') {
      setStatusText('Signing out');
      setPhase('status');
      await flush();
      setTimeout(() => setPhase('lock'), 1200);
    } else if (a === 'shutdown') {
      setStatusText('Shutting down');
      setPhase('status');
      await flush();
      setTimeout(onExit, 1500);
    } else if (a === 'restart') {
      setStatusText('Restarting');
      setPhase('status');
      await flush();
      setTimeout(() => {
        closeAllWindows();
        setPhase('boot');
        setTimeout(() => setPhase('lock'), 2200);
      }, 1500);
    }
  };

  // Close panels when clicking elsewhere.
  useEffect(() => {
    if (!panel) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('.w11-panel, .w11-menu, .w11-tb-start, .w11-tb-search, .w11-tb-quick, .w11-tb-clock')) return;
      closePanels();
    };
    addEventListener('pointerdown', onDown, true);
    return () => removeEventListener('pointerdown', onDown, true);
  }, [panel]);

  // Global keyboard shortcuts.
  useEffect(() => {
    if (phase !== 'desktop') return;
    let metaAlone = false;
    let altTabIndex = 0;
    const active = () => {
      const { windows, activeId } = useWindows.getState();
      return windows.find((w) => w.id === activeId);
    };
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Meta') {
        metaAlone = true;
        return;
      }
      if (e.metaKey) metaAlone = false;
      const k = e.key.toLowerCase();
      if (e.metaKey) {
        const w = active();
        if (k === 'd') minimizeAll();
        else if (k === 'e') openWindow('explorer');
        else if (k === 'i') openWindow('settings');
        else if (k === 's') togglePanel('search');
        else if (k === 'a') togglePanel('quick');
        else if (k === 'n') togglePanel('notifications');
        else if (k === 'm') minimizeAll();
        else if (k === 'l') setPhase('lock');
        else if (k === 'arrowleft' && w) snapWindow(w.id, 'left');
        else if (k === 'arrowright' && w) snapWindow(w.id, 'right');
        else if (k === 'arrowup' && w) maximizeWindow(w.id);
        else if (k === 'arrowdown' && w) w.state === 'maximized' || w.snap ? restoreWindow(w.id) : minimizeWindow(w.id);
        else return;
        e.preventDefault();
        return;
      }
      if (e.ctrlKey && e.shiftKey && k === 'escape') {
        e.preventDefault();
        openWindow('taskmgr');
      } else if (e.ctrlKey && k === 'escape') {
        e.preventDefault();
        togglePanel('start');
      } else if (e.altKey && k === 'f4') {
        e.preventDefault();
        const w = active();
        if (w) void closeWindow(w.id);
      } else if (e.altKey && k === 'tab') {
        e.preventDefault();
        altTabIndex = useUi.getState().altTab ? altTabIndex + (e.shiftKey ? -1 : 1) : 1;
        if (useWindows.getState().windows.length) useUi.setState({ altTab: { index: Math.max(0, altTabIndex) } });
      } else if (k === 'escape' && useUi.getState().panel) {
        closePanels();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Meta' && metaAlone) {
        metaAlone = false;
        togglePanel('start');
      }
      if (e.key === 'Alt' && useUi.getState().altTab) {
        const list = [...useWindows.getState().windows].sort((a, b) => b.z - a.z);
        const target = list[useUi.getState().altTab!.index % list.length];
        useUi.setState({ altTab: null });
        if (target) focusWindow(target.id);
      }
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
    };
  }, [phase]);

  const accentDark = `color-mix(in srgb, ${accent} 55%, white)`;

  return (
    <div
      className={`w11 ${transparency ? '' : 'no-transparency'}`}
      data-theme={theme}
      style={
        {
          '--accent': accent,
          '--accent-fg': theme === 'dark' ? accentDark : accent,
          '--accent-bg': theme === 'dark' ? accentDark : accent,
        } as React.CSSProperties
      }
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="w11-wallpaper" style={{ background: wallpaper }} />
      {(phase === 'desktop' || phase === 'lock') && (
        <div className="w11-session" style={{ visibility: phase === 'desktop' ? 'visible' : 'hidden' }}>
          <Desktop />
          <WindowLayer />
          <Taskbar />
          {(panel === 'start' || panel === 'search') && (
            <StartMenu key={panel} initialMode={panel === 'search' ? 'search' : 'pinned'} onPower={(a) => void power(a)} />
          )}
          {panel === 'quick' && <QuickSettings onFullscreen={() => void toggleFullscreen()} />}
          {panel === 'notifications' && <NotificationCenter />}
          <Toasts />
          <FileDialog />
          <Dialogs />
          <ContextMenu />
          <AltTab />
        </div>
      )}
      {phase === 'lock' && <LockScreen wallpaper={wallpaper} onUnlock={unlock} onPower={() => void power('shutdown')} />}
      {phase === 'status' && <StatusScreen text={statusText} />}
      {phase === 'boot' && <BootScreen />}
      {phase === 'sleep' && <div className="w11-sleep" onPointerDown={() => setPhase('lock')} onKeyDown={() => setPhase('lock')} tabIndex={0} autoFocus />}
      <div className="w11-filter-brightness" style={{ opacity: (100 - brightness) / 100 * 0.85 }} />
      {night && <div className="w11-filter-night" />}
    </div>
  );
}
