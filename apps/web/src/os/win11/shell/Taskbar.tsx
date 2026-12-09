import { useRef, useState } from 'react';
import { allApps, getApp } from '../../../kernel/apps';
import { closeWindow, minimizeAll, openWindow, toggleFromTaskbar, useWindows, focusWindow } from '../../../kernel/windows';
import { useSetting } from '../../../kernel/settings';
import { useSyncStatus } from '../../../kernel/sync';
import { useNotifications } from '../../../kernel/notifications';
import { Glyph, StartLogo } from '../icons';
import { openMenu, togglePanel, useUi } from '../ui';
import { useClock } from './useClock';

function TrayClock() {
  const now = useClock();
  const [h24] = useSetting('win.clock24', false);
  const count = useNotifications((s) => s.items.length);
  const panel = useUi((s) => s.panel);
  return (
    <button className={`w11-tb-clock ${panel === 'notifications' ? 'on' : ''}`} onClick={() => togglePanel('notifications')}>
      <div className="w11-tb-clock-text">
        <span>{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: !h24 })}</span>
        <span>{now.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })}</span>
      </div>
      {count > 0 ? <span className="w11-tb-badge">{count > 9 ? '9+' : count}</span> : <Glyph name="bell" size={14} />}
    </button>
  );
}

function SyncIndicator() {
  const { status, error } = useSyncStatus();
  const title =
    status === 'error'
      ? `Not saved – ${error ?? 'offline'}. Retrying…`
      : status === 'saving' || status === 'pending'
        ? 'Saving changes…'
        : 'All changes saved to your account';
  return (
    <span className={`w11-tb-sync ${status}`} title={title}>
      <Glyph name={status === 'error' ? 'cloudOff' : 'cloud'} size={15} />
      {(status === 'saving' || status === 'pending') && <span className="w11-tb-sync-dot" />}
    </span>
  );
}

function AppButton({ appId, pinned }: { appId: string; pinned: boolean }) {
  const app = getApp(appId);
  const allWins = useWindows((s) => s.windows);
  const activeId = useWindows((s) => s.activeId);
  const wins = allWins.filter((w) => w.appId === appId);
  const [pins, setPins] = useSetting<string[]>('win.taskbarPins', []);
  const [hover, setHover] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [bounce, setBounce] = useState(false);
  if (!app) return null;
  const isActive = wins.some((w) => w.id === activeId);

  const click = () => {
    setHover(false);
    if (!wins.length) {
      setBounce(true);
      setTimeout(() => setBounce(false), 400);
      openWindow(appId);
    } else if (wins.length === 1) toggleFromTaskbar(wins[0].id);
    else {
      const top = [...wins].sort((a, b) => b.z - a.z)[0];
      if (isActive) setHover(true);
      else focusWindow(top.id);
    }
  };

  const menu = (e: React.MouseEvent) => {
    e.preventDefault();
    setHover(false);
    openMenu({ clientX: e.clientX, clientY: e.clientY - 4 }, [
      { label: app.name, icon: app.icon(16), onClick: () => openWindow(appId) },
      pinned
        ? { label: 'Unpin from taskbar', icon: <Glyph name="unpin" />, onClick: () => setPins(pins.filter((p) => p !== appId)) }
        : { label: 'Pin to taskbar', icon: <Glyph name="pin" />, onClick: () => setPins([...pins, appId]) },
      ...(wins.length
        ? [
            { separator: true },
            {
              label: wins.length > 1 ? 'Close all windows' : 'Close window',
              icon: <Glyph name="close" />,
              onClick: () => wins.forEach((w) => void closeWindow(w.id)),
            },
          ]
        : []),
    ]);
  };

  return (
    <div
      className="w11-tb-appwrap"
      onPointerEnter={() => wins.length && (timer.current = setTimeout(() => setHover(true), 500))}
      onPointerLeave={() => {
        clearTimeout(timer.current);
        setHover(false);
      }}
    >
      <button
        className={`w11-tb-btn w11-tb-app ${wins.length ? 'running' : ''} ${isActive ? 'active' : ''} ${bounce ? 'bounce' : ''}`}
        onClick={click}
        onContextMenu={menu}
        aria-label={app.name}
      >
        {app.icon(24)}
        <span className="w11-tb-ind" />
      </button>
      {hover && wins.length > 0 && (
        <div className="w11-tb-preview acrylic">
          {wins.map((w) => (
            <div
              key={w.id}
              className={`w11-tb-preview-item ${w.id === activeId ? 'active' : ''}`}
              onClick={() => {
                setHover(false);
                toggleFromTaskbar(w.id);
              }}
            >
              <span>{app.icon(16)}</span>
              <span className="w11-tb-preview-title">{w.title}</span>
              <button
                className="w11-icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  void closeWindow(w.id);
                }}
              >
                <Glyph name="close" size={10} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Taskbar() {
  const [pins] = useSetting<string[]>('win.taskbarPins', []);
  const [align] = useSetting('win.taskbarAlign', 'center');
  const [wifi] = useSetting('win.wifi', true);
  const [airplane] = useSetting('win.airplane', false);
  const [volume] = useSetting('win.volume', 60);
  const panel = useUi((s) => s.panel);
  const windows = useWindows((s) => s.windows);
  const running = [...new Set(windows.map((w) => w.appId))].filter((id) => !pins.includes(id));
  const valid = new Set(allApps().map((a) => a.id));

  return (
    <div
      className={`w11-taskbar acrylic align-${align}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if ((e.target as HTMLElement).closest('.w11-tb-app')) return;
        openMenu(e, [
          { label: 'Taskbar settings', icon: <Glyph name="settings" />, onClick: () => openWindow('settings', { page: 'taskbar' }) },
          { label: 'Task Manager', icon: <Glyph name="bars" />, onClick: () => openWindow('taskmgr') },
        ]);
      }}
    >
      <div className="w11-tb-center">
        <button
          className={`w11-tb-btn w11-tb-start ${panel === 'start' ? 'on' : ''}`}
          onClick={() => togglePanel('start')}
          aria-label="Start"
        >
          <StartLogo size={24} />
        </button>
        <button className={`w11-tb-search ${panel === 'search' ? 'on' : ''}`} onClick={() => togglePanel('search')}>
          <Glyph name="search" size={16} />
          <span>Search</span>
        </button>
        {pins.filter((p) => valid.has(p)).map((id) => (
          <AppButton key={id} appId={id} pinned />
        ))}
        {running.map((id) => (
          <AppButton key={id} appId={id} pinned={false} />
        ))}
      </div>
      <div className="w11-tb-tray">
        <SyncIndicator />
        <button className={`w11-tb-btn w11-tb-quick ${panel === 'quick' ? 'on' : ''}`} onClick={() => togglePanel('quick')}>
          <Glyph name={airplane ? 'airplane' : 'wifi'} size={16} style={{ opacity: wifi || airplane ? 1 : 0.45 }} />
          <Glyph name={volume === 0 ? 'mute' : 'volume'} size={16} />
          <Glyph name="battery" size={16} />
        </button>
        <TrayClock />
        <div className="w11-tb-showdesk" title="Show desktop" onClick={minimizeAll} />
      </div>
    </div>
  );
}
