import { useEffect, useMemo, useRef, useState } from 'react';
import { allApps, kernelConfig } from '../../../kernel/apps';
import { openWindow } from '../../../kernel/windows';
import { launchNode } from '../../../kernel/runtime';
import { resolvePath, search, useVfs } from '../../../kernel/vfs';
import type { AppManifest, FsNode } from '../../../kernel/types';
import { NodeIcon, Sym } from '../icons';
import { openMenu, setOverview, useUi } from '../ui';
import { activateApp, appMenu } from './Dock';
import { displayPath } from '../fileops';

/** Settings panels searchable from the overview: [page, title, keywords]. */
export const SETTINGS_INDEX: [string, string, string][] = [
  ['wifi', 'Wi-Fi', 'wifi wireless network internet'],
  ['network', 'Network', 'network wired ethernet proxy vpn'],
  ['bluetooth', 'Bluetooth', 'bluetooth devices'],
  ['displays', 'Displays', 'display monitor screen night light brightness resolution'],
  ['sound', 'Sound', 'sound volume audio speaker microphone'],
  ['power', 'Power', 'power battery suspend performance'],
  ['appearance', 'Appearance', 'appearance theme dark light style accent color background wallpaper'],
  ['desktop', 'Ubuntu Desktop', 'dock desktop icons taskbar panel autohide'],
  ['notifications', 'Notifications', 'notifications do not disturb'],
  ['multitasking', 'Multitasking', 'multitasking hot corner workspaces'],
  ['apps', 'Apps', 'apps applications default'],
  ['privacy', 'Privacy & Security', 'privacy security lock screen'],
  ['keyboard', 'Keyboard', 'keyboard shortcuts input'],
  ['datetime', 'Date & Time', 'date time clock 24-hour timezone'],
  ['users', 'Users', 'users account name'],
  ['about', 'About', 'about system info device name hostname storage'],
];

function AppTile({ app, size = 96, onLaunch }: { app: AppManifest; size?: number; onLaunch: () => void }) {
  return (
    <button
      className="gn-app-tile"
      onClick={onLaunch}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openMenu(e, appMenu(app.id));
      }}
    >
      {app.icon(size)}
      <span>{app.name}</span>
    </button>
  );
}

export default function Overview() {
  const overview = useUi((s) => s.overview);
  const [q, setQ] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const rev = useVfs((s) => s.rev);
  const apps = useMemo(() => allApps().filter((a) => !a.hidden).sort((a, b) => a.name.localeCompare(b.name)), []);

  useEffect(() => {
    if (overview === 'off') setQ('');
    else requestAnimationFrame(() => inputRef.current?.focus());
  }, [overview]);

  // Typing anywhere in the overview starts a search.
  useEffect(() => {
    if (overview === 'off') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (q) setQ('');
        else setOverview('off');
        return;
      }
      if (document.activeElement !== inputRef.current && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) inputRef.current?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [overview, q]);

  const query = q.trim().toLowerCase();
  const results = useMemo(() => {
    if (!query) return null;
    const appHits = apps.filter((a) => a.name.toLowerCase().includes(query) || a.id.includes(query) || (a.category ?? '').toLowerCase().includes(query));
    const settingHits = SETTINGS_INDEX.filter(([, t, k]) => t.toLowerCase().includes(query) || k.includes(query)).slice(0, 5);
    const home = resolvePath(kernelConfig().homePath);
    const files: FsNode[] = home ? search(home.id, query, 40).filter((n) => !n.name.startsWith('.') && !displayPath(n.id).includes('/.')).slice(0, 6) : [];
    return { appHits, settingHits, files };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, apps, rev]);

  const launchFirst = () => {
    if (!results) return;
    if (results.appHits[0]) activateApp(results.appHits[0].id);
    else if (results.settingHits[0]) (setOverview('off'), openWindow('settings', { page: results.settingHits[0][0] }));
    else if (results.files[0]) (setOverview('off'), launchNode(results.files[0].id));
  };

  if (overview === 'off') return null;

  return (
    <div className={`gn-overview mode-${overview} ${results ? 'searching' : ''}`} onClick={() => setOverview('off')} onContextMenu={(e) => e.preventDefault()}>
      <div className="gn-ov-search" onClick={(e) => e.stopPropagation()}>
        <Sym name="search" size={16} />
        <input
          ref={inputRef}
          value={q}
          placeholder="Type to search"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && launchFirst()}
          spellCheck={false}
        />
        {q && (
          <button onClick={() => setQ('')}>
            <Sym name="close" size={12} weight={1.8} />
          </button>
        )}
      </div>

      {results ? (
        <div className="gn-ov-results" onClick={(e) => e.stopPropagation()}>
          {!results.appHits.length && !results.settingHits.length && !results.files.length && (
            <div className="gn-ov-noresults">
              <Sym name="search" size={64} weight={1} />
              <b>No Results</b>
              <span>Try a different search.</span>
            </div>
          )}
          {results.appHits.length > 0 && (
            <div className="gn-ov-approw">
              {results.appHits.map((a) => (
                <AppTile key={a.id} app={a} size={64} onLaunch={() => activateApp(a.id)} />
              ))}
            </div>
          )}
          {results.settingHits.length > 0 && (
            <div className="gn-ov-provider">
              <div className="gn-ov-provider-head">{allApps().find((a) => a.id === 'settings')?.icon(48)}<span>Settings</span></div>
              <div className="gn-ov-provider-list">
                {results.settingHits.map(([page, title]) => (
                  <button key={page} onClick={() => (setOverview('off'), openWindow('settings', { page }))}>
                    <b>{title}</b>
                  </button>
                ))}
              </div>
            </div>
          )}
          {results.files.length > 0 && (
            <div className="gn-ov-provider">
              <div className="gn-ov-provider-head">{allApps().find((a) => a.id === 'files')?.icon(48)}<span>Files</span></div>
              <div className="gn-ov-provider-list">
                {results.files.map((n) => (
                  <button key={n.id} onClick={() => (setOverview('off'), launchNode(n.id))}>
                    <NodeIcon node={n} size={32} />
                    <span>
                      <b>{n.name}</b>
                      <small>{displayPath(n.parentId!)}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        overview === 'apps' && (
          <div className="gn-appgrid" onClick={(e) => e.stopPropagation()}>
            <div className="gn-appgrid-page">
              {apps.map((a) => (
                <AppTile key={a.id} app={a} onLaunch={() => (setOverview('off'), openWindow(a.id))} />
              ))}
            </div>
            <div className="gn-appgrid-dots">
              <i className="on" />
            </div>
          </div>
        )
      )}
    </div>
  );
}
