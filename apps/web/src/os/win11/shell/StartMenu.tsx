import { useEffect, useMemo, useRef, useState } from 'react';
import { allApps, getApp, kernelConfig } from '../../../kernel/apps';
import { openWindow } from '../../../kernel/windows';
import { useSetting } from '../../../kernel/settings';
import { launchNode } from '../../../kernel/runtime';
import { pathOf, resolvePath, search, useVfs, isInTrash } from '../../../kernel/vfs';
import type { FsNode } from '../../../kernel/types';
import { AppIcons, Glyph, fileIconFor, FolderIcon } from '../icons';
import { closePanels, openMenu, useUi } from '../ui';
import { winPaths } from '../paths';

export type PowerAction = 'lock' | 'signout' | 'sleep' | 'shutdown' | 'restart';

const SETTINGS_PAGES = [
  { id: 'background', name: 'Background', keywords: 'wallpaper personalize picture' },
  { id: 'colors', name: 'Colors', keywords: 'dark mode light theme accent transparency' },
  { id: 'taskbar', name: 'Taskbar', keywords: 'alignment left center' },
  { id: 'display', name: 'Display', keywords: 'brightness night light screen' },
  { id: 'sound', name: 'Sound', keywords: 'volume audio' },
  { id: 'storage', name: 'Storage', keywords: 'disk space usage' },
  { id: 'about', name: 'About', keywords: 'system info device name version' },
  { id: 'datetime', name: 'Date & time', keywords: 'clock 24 hour' },
  { id: 'apps', name: 'Installed apps', keywords: 'programs uninstall' },
  { id: 'account', name: 'Your info', keywords: 'account user name' },
];

const relTime = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 2) return 'Yesterday';
  return new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
};

function useRecent(limit = 6) {
  const nodes = useVfs((s) => s.nodes);
  return useMemo(() => {
    const homeId = resolvePath(kernelConfig().homePath)?.id;
    if (!homeId) return [];
    return Object.values(nodes)
      .filter((n) => n.kind === 'file' && !isInTrash(n.id) && pathOf(n.id).startsWith(kernelConfig().homePath))
      .sort((a, b) => b.modified - a.modified)
      .slice(0, limit);
  }, [nodes, limit]);
}

function nodeIcon(n: FsNode, size: number) {
  return n.kind === 'dir' ? FolderIcon(size) : fileIconFor(n.name, size);
}

export default function StartMenu({ initialMode, onPower }: { initialMode: 'pinned' | 'search'; onPower: (a: PowerAction) => void }) {
  const [mode, setMode] = useState<'pinned' | 'all' | 'search'>(initialMode);
  const [query, setQuery] = useState('');
  const [pins, setPins] = useSetting<string[]>('win.startPins', []);
  const [tbPins, setTbPins] = useSetting<string[]>('win.taskbarPins', []);
  const inputRef = useRef<HTMLInputElement>(null);
  const recent = useRecent();
  const user = kernelConfig().user;
  const [sel, setSel] = useState(0);

  useEffect(() => inputRef.current?.focus(), [mode]);

  const launch = (appId: string, args = {}) => {
    closePanels();
    openWindow(appId, args);
  };

  const appMenu = (e: React.MouseEvent, appId: string) => {
    e.preventDefault();
    const inStart = pins.includes(appId);
    const inTb = tbPins.includes(appId);
    openMenu(e, [
      { label: 'Open', icon: <Glyph name="open" />, onClick: () => launch(appId) },
      inStart
        ? { label: 'Unpin from Start', icon: <Glyph name="unpin" />, onClick: () => setPins(pins.filter((p) => p !== appId)) }
        : { label: 'Pin to Start', icon: <Glyph name="pin" />, onClick: () => setPins([...pins, appId]) },
      inTb
        ? { label: 'Unpin from taskbar', icon: <Glyph name="unpin" />, onClick: () => setTbPins(tbPins.filter((p) => p !== appId)) }
        : { label: 'Pin to taskbar', icon: <Glyph name="pin" />, onClick: () => setTbPins([...tbPins, appId]) },
      ...(inStart
        ? [
            { separator: true },
            {
              label: 'Move to front',
              icon: <Glyph name="up" />,
              onClick: () => setPins([appId, ...pins.filter((p) => p !== appId)]),
            },
          ]
        : []),
    ]);
  };

  // ---------------- search ----------------
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { apps: [], files: [], settings: [] };
    const apps = allApps().filter((a) => !a.hidden && a.name.toLowerCase().includes(q));
    const homeId = resolvePath(kernelConfig().homePath)?.id;
    const files = homeId ? search(homeId, q, 8) : [];
    const settings = SETTINGS_PAGES.filter((p) => (p.name + ' ' + p.keywords).toLowerCase().includes(q)).slice(0, 4);
    return { apps, files, settings };
  }, [query]);

  type Result = { key: string; run: () => void };
  const flat: Result[] = [
    ...results.apps.map((a) => ({ key: 'a' + a.id, run: () => launch(a.id) })),
    ...results.settings.map((p) => ({ key: 's' + p.id, run: () => launch('settings', { page: p.id }) })),
    ...results.files.map((f) => ({
      key: 'f' + f.id,
      run: () => {
        closePanels();
        launchNode(f.id);
      },
    })),
  ];

  const onKey = (e: React.KeyboardEvent) => {
    if (mode !== 'search') return;
    if (e.key === 'ArrowDown') (e.preventDefault(), setSel((s) => Math.min(s + 1, flat.length - 1)));
    if (e.key === 'ArrowUp') (e.preventDefault(), setSel((s) => Math.max(s - 1, 0)));
    if (e.key === 'Enter') flat[sel]?.run();
  };

  const best = flat[0];
  const bestApp = results.apps[0];
  const bestFile = !bestApp && !results.settings.length ? results.files[0] : undefined;
  const bestSetting = !bestApp ? results.settings[0] : undefined;

  const sortedApps = allApps()
    .filter((a) => !a.hidden)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="w11-start w11-panel acrylic" onKeyDown={onKey}>
      <div className="w11-start-search">
        <Glyph name="search" size={16} />
        <input
          ref={inputRef}
          placeholder="Search for apps, settings, and documents"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSel(0);
            setMode(e.target.value ? 'search' : mode === 'search' ? 'pinned' : mode);
          }}
        />
      </div>

      {mode === 'pinned' && (
        <div className="w11-start-body">
          <div className="w11-start-head">
            <span>Pinned</span>
            <button className="w11-btn small" onClick={() => setMode('all')}>
              All apps <Glyph name="chevronRight" size={10} />
            </button>
          </div>
          <div className="w11-start-pins">
            {pins
              .map(getApp)
              .filter(Boolean)
              .map((a) => (
                <button key={a!.id} className="w11-start-pin" onClick={() => launch(a!.id)} onContextMenu={(e) => appMenu(e, a!.id)}>
                  {a!.icon(32)}
                  <span>{a!.name}</span>
                </button>
              ))}
          </div>
          <div className="w11-start-head">
            <span>Recommended</span>
          </div>
          <div className="w11-start-recs">
            {recent.length === 0 && <div className="w11-start-empty">Your recent files will show up here.</div>}
            {recent.map((n) => (
              <button
                key={n.id}
                className="w11-start-rec"
                onClick={() => {
                  closePanels();
                  launchNode(n.id);
                }}
              >
                {nodeIcon(n, 32)}
                <div>
                  <div className="w11-start-rec-name">{n.name}</div>
                  <div className="w11-start-rec-time">{relTime(n.modified)}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'all' && (
        <div className="w11-start-body">
          <div className="w11-start-head">
            <span>All apps</span>
            <button className="w11-btn small" onClick={() => setMode('pinned')}>
              <Glyph name="chevronLeft" size={10} /> Back
            </button>
          </div>
          <div className="w11-start-all">
            {sortedApps.map((a, i) => {
              const letter = a.name[0].toUpperCase();
              const showLetter = i === 0 || sortedApps[i - 1].name[0].toUpperCase() !== letter;
              return (
                <div key={a.id}>
                  {showLetter && <div className="w11-start-letter">{letter}</div>}
                  <button className="w11-start-allitem" onClick={() => launch(a.id)} onContextMenu={(e) => appMenu(e, a.id)}>
                    {a.icon(24)}
                    <span>{a.name}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'search' && (
        <div className="w11-start-body search">
          {!query && <div className="w11-start-empty">Type to search apps, settings and your files.</div>}
          {query && !best && <div className="w11-start-empty">No results for “{query}”.</div>}
          {best && (
            <div className="w11-search-layout">
              <div className="w11-search-list">
                {results.apps.length > 0 && <div className="w11-search-group">Apps</div>}
                {results.apps.map((a, i) => (
                  <button key={a.id} className={`w11-search-item ${sel === i ? 'sel' : ''}`} onClick={() => launch(a.id)} onPointerEnter={() => setSel(i)}>
                    {a.icon(20)} <span>{a.name}</span>
                  </button>
                ))}
                {results.settings.length > 0 && <div className="w11-search-group">Settings</div>}
                {results.settings.map((p, i) => {
                  const idx = results.apps.length + i;
                  return (
                    <button key={p.id} className={`w11-search-item ${sel === idx ? 'sel' : ''}`} onClick={() => launch('settings', { page: p.id })} onPointerEnter={() => setSel(idx)}>
                      {AppIcons.settings(20)} <span>{p.name}</span>
                    </button>
                  );
                })}
                {results.files.length > 0 && <div className="w11-search-group">Documents</div>}
                {results.files.map((f, i) => {
                  const idx = results.apps.length + results.settings.length + i;
                  return (
                    <button
                      key={f.id}
                      className={`w11-search-item ${sel === idx ? 'sel' : ''}`}
                      onClick={() => flat[idx].run()}
                      onPointerEnter={() => setSel(idx)}
                    >
                      {nodeIcon(f, 20)}
                      <span>
                        {f.name}
                        <small>{winPaths.display(pathOf(f.parentId!))}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="w11-search-best">
                {bestApp && (
                  <>
                    {bestApp.icon(64)}
                    <div className="w11-search-best-name">{bestApp.name}</div>
                    <div className="w11-search-best-kind">App</div>
                    <button className="w11-btn accent" onClick={() => launch(bestApp.id)}>
                      Open
                    </button>
                  </>
                )}
                {bestSetting && (
                  <>
                    {AppIcons.settings(64)}
                    <div className="w11-search-best-name">{bestSetting.name}</div>
                    <div className="w11-search-best-kind">System settings</div>
                    <button className="w11-btn accent" onClick={() => launch('settings', { page: bestSetting.id })}>
                      Open
                    </button>
                  </>
                )}
                {bestFile && (
                  <>
                    {nodeIcon(bestFile, 64)}
                    <div className="w11-search-best-name">{bestFile.name}</div>
                    <div className="w11-search-best-kind">{winPaths.display(pathOf(bestFile.id))}</div>
                    <button className="w11-btn accent" onClick={() => best.run()}>
                      Open
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="w11-start-foot">
        <button
          className="w11-start-user"
          onClick={(e) =>
            openMenu({ clientX: e.clientX, clientY: e.clientY - 120 }, [
              { label: 'Change account settings', icon: <Glyph name="person" />, onClick: () => launch('settings', { page: 'account' }) },
              { label: 'Lock', icon: <Glyph name="lock" />, onClick: () => onPower('lock') },
              { label: 'Sign out', icon: <Glyph name="back" />, onClick: () => onPower('signout') },
            ])
          }
        >
          <span className="w11-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span>
          <span>{user.displayName}</span>
        </button>
        <button
          className="w11-icon-btn big"
          title="Power"
          onClick={(e) =>
            openMenu({ clientX: e.clientX - 60, clientY: e.clientY - 150 }, [
              { label: 'Lock', icon: <Glyph name="lock" />, onClick: () => onPower('lock') },
              { label: 'Sleep', icon: <Glyph name="moon" />, onClick: () => onPower('sleep') },
              { label: 'Shut down', icon: <Glyph name="power" />, onClick: () => onPower('shutdown') },
              { label: 'Restart', icon: <Glyph name="restart" />, onClick: () => onPower('restart') },
            ])
          }
        >
          <Glyph name="power" size={16} />
        </button>
      </div>
    </div>
  );
}

export { useUi };
