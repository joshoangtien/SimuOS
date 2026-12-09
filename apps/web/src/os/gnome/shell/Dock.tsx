import { useState } from 'react';
import { allApps, getApp } from '../../../kernel/apps';
import { getSetting, setSetting, useSetting } from '../../../kernel/settings';
import { closeWindow, focusWindow, minimizeWindow, openWindow, useWindows } from '../../../kernel/windows';
import { useDir, trashDir } from '../../../kernel/vfs';
import type { WindowState } from '../../../kernel/types';
import { K } from '../flavor';
import { AppIcons, Sym } from '../icons';
import { openMenu, setOverview, toggleOverview, useUi, type MenuItem } from '../ui';
import { DND_TYPE, emptyTrashConfirm, trashNodes } from '../fileops';

export function pinApp(id: string, pin: boolean) {
  const pins = getSetting<string[]>(K.dockPins, []).filter((p) => p !== id);
  if (pin) pins.push(id);
  setSetting(K.dockPins, pins);
}

/** Click behaviour of a dock/dash icon (Ubuntu "focus, minimize or previews"). */
export function activateApp(appId: string, e?: { clientX: number; clientY: number }) {
  const { windows, activeId } = useWindows.getState();
  const mine = windows.filter((w) => w.appId === appId).sort((a, b) => b.z - a.z);
  setOverview('off');
  if (!mine.length) return void openWindow(appId);
  const activeMine = mine.some((w) => w.id === activeId && w.state !== 'minimized');
  if (mine.length === 1) {
    if (activeMine) minimizeWindow(mine[0].id);
    else focusWindow(mine[0].id);
    return;
  }
  if (!activeMine) {
    // Raise every window of the app, most recent last.
    [...mine].reverse().forEach((w) => focusWindow(w.id));
    return;
  }
  if (e) openMenu(e, windowList(mine));
}

function windowList(mine: WindowState[]): MenuItem[] {
  return mine.map((w) => ({ label: w.title, icon: getApp(w.appId)?.icon(16), onClick: () => focusWindow(w.id) }));
}

export function appMenu(appId: string): MenuItem[] {
  const app = getApp(appId);
  const pins = getSetting<string[]>(K.dockPins, []);
  const mine = useWindows.getState().windows.filter((w) => w.appId === appId);
  return [
    ...windowList(mine),
    ...(mine.length ? [{ separator: true }] : []),
    ...(app?.singleInstance && mine.length ? [] : [{ label: 'New Window', onClick: () => void (setOverview('off'), openWindow(appId, {}, {})) }]),
    { separator: true },
    pins.includes(appId) ? { label: 'Unpin', onClick: () => pinApp(appId, false) } : { label: 'Pin to Dash', onClick: () => pinApp(appId, true) },
    { label: 'App Details', onClick: () => void (setOverview('off'), openWindow('settings', { page: 'apps' })) },
    ...(mine.length ? [{ separator: true }, { label: mine.length > 1 ? `Quit ${mine.length} Windows` : 'Quit', onClick: () => mine.forEach((w) => void closeWindow(w.id)) }] : []),
  ];
}

function DockItem({ appId, size, vertical }: { appId: string; size: number; vertical: boolean }) {
  const app = getApp(appId);
  const wins = useWindows((s) => s.windows);
  const activeId = useWindows((s) => s.activeId);
  const mine = wins.filter((w) => w.appId === appId);
  const focused = mine.some((w) => w.id === activeId && w.state !== 'minimized');
  const [hover, setHover] = useState(false);
  const [drop, setDrop] = useState(false);
  if (!app) return null;
  return (
    <div
      className={`gn-dock-item ${focused ? 'focused' : ''} ${drop ? 'drop' : ''}`}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onClick={(e) => activateApp(appId, e)}
      onAuxClick={(e) => e.button === 1 && openWindow(appId)}
      onContextMenu={(e) => {
        e.preventDefault();
        openMenu(e, appMenu(appId));
      }}
      onDragOver={(e) => {
        if (app.fileTypes && e.dataTransfer.types.includes(DND_TYPE)) {
          e.preventDefault();
          setDrop(true);
        }
      }}
      onDragLeave={() => setDrop(false)}
      onDrop={(e) => {
        setDrop(false);
        const ids = JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]') as string[];
        ids.forEach((nodeId) => openWindow(appId, { nodeId }));
      }}
    >
      <span className="gn-dock-icon">{app.icon(size)}</span>
      {mine.length > 0 && (
        <span className="gn-dock-dots">
          {mine.slice(0, 4).map((w) => (
            <i key={w.id} />
          ))}
        </span>
      )}
      {hover && <span className={`gn-tooltip ${vertical ? 'right' : 'top'}`}>{app.name}</span>}
    </div>
  );
}

function TrashItem({ size, vertical }: { size: number; vertical: boolean }) {
  const t = trashDir();
  const items = useDir(t?.id);
  const [hover, setHover] = useState(false);
  const [drop, setDrop] = useState(false);
  return (
    <div
      className={`gn-dock-item ${drop ? 'drop' : ''}`}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onClick={() => {
        setOverview('off');
        openWindow('files', { trash: true });
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        openMenu(e, [
          { label: 'Open', onClick: () => openWindow('files', { trash: true }) },
          { label: 'Empty Trash…', disabled: !items.length, onClick: () => void emptyTrashConfirm() },
        ]);
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DND_TYPE)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          setDrop(true);
        }
      }}
      onDragLeave={() => setDrop(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrop(false);
        void trashNodes(JSON.parse(e.dataTransfer.getData(DND_TYPE) || '[]'));
      }}
    >
      <span className="gn-dock-icon">{items.length ? AppIcons['trash-full'](size) : AppIcons.trash(size)}</span>
      {hover && <span className={`gn-tooltip ${vertical ? 'right' : 'top'}`}>Trash</span>}
    </div>
  );
}

export default function Dock() {
  const [pins] = useSetting<string[]>(K.dockPins, []);
  const [size] = useSetting(K.dockSize, 48);
  const [position] = useSetting(K.dockPosition, 'left');
  const [autohide] = useSetting(K.dockAutohide, false);
  const [showTrash] = useSetting(K.dockTrash, true);
  const windows = useWindows((s) => s.windows);
  const overview = useUi((s) => s.overview);
  const dragging = useUi((s) => s.dragging);
  const [reveal, setReveal] = useState(false);
  const vertical = position === 'left';

  const running = [...new Set(windows.map((w) => w.appId))].filter((id) => !pins.includes(id) && getApp(id));
  const ids = [...pins.filter((p) => getApp(p) && allApps().some((a) => a.id === p)), ...running];
  const hidden = autohide && !reveal && overview === 'off' && !dragging;

  return (
    <>
      {autohide && <div className={`gn-dock-hotzone ${position}`} onPointerEnter={() => setReveal(true)} onDragEnter={() => setReveal(true)} />}
      <div
        className={`gn-dock ${position} ${hidden ? 'hidden' : ''} ${autohide ? 'floating' : ''}`}
        style={{ ['--dock-icon' as string]: `${size}px` }}
        onPointerLeave={() => setReveal(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="gn-dock-apps">
          {ids.map((id, i) => (
            <div key={id} className="gn-dock-slot">
              {i === pins.length && running.length > 0 && pins.length > 0 && <span className="gn-dock-sep" />}
              <DockItem appId={id} size={size} vertical={vertical} />
            </div>
          ))}
          {showTrash && (
            <>
              <span className="gn-dock-sep" />
              <TrashItem size={size} vertical={vertical} />
            </>
          )}
        </div>
        <div className="gn-dock-bottom">
          <button
            className={`gn-dock-item gn-showapps ${overview === 'apps' ? 'focused' : ''}`}
            onClick={() => toggleOverview('apps')}
            title="Show Apps"
          >
            <span className="gn-dock-icon gn-showapps-icon" style={{ width: size, height: size }}>
              <Sym name="apps" size={Math.round(size * 0.5)} weight={1} />
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
