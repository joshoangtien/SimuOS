import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppProps } from '../../../kernel/types';
import { allApps, kernelConfig } from '../../../kernel/apps';
import { useSetting } from '../../../kernel/settings';
import { setWindowArgs, openWindow } from '../../../kernel/windows';
import { setDnd, useNotifications } from '../../../kernel/notifications';
import * as fs from '../../../kernel/vfs';
import { useSyncStatus } from '../../../kernel/sync';
import { AppIcons, Glyph } from '../icons';
import { ACCENTS, SOLID_COLORS, WALLPAPERS, wallpaperCss } from '../wallpapers';
import { Slider } from '../shell/Panels';
import { deleteNodes, fmtSize, specialDir } from '../fileops';
import { pickFile } from '../ui';
import './settings.css';

type PageId =
  | 'system'
  | 'display'
  | 'sound'
  | 'notifications'
  | 'storage'
  | 'about'
  | 'bluetooth'
  | 'network'
  | 'personalization'
  | 'background'
  | 'colors'
  | 'taskbar'
  | 'apps'
  | 'account'
  | 'datetime'
  | 'update';

const NAV: { id: PageId; label: string; icon: string; color: string }[] = [
  { id: 'system', label: 'System', icon: 'system', color: '#0078d4' },
  { id: 'bluetooth', label: 'Bluetooth & devices', icon: 'bluetooth', color: '#0078d4' },
  { id: 'network', label: 'Network & internet', icon: 'wifi', color: '#0c69c4' },
  { id: 'personalization', label: 'Personalization', icon: 'brush', color: '#d84a8e' },
  { id: 'apps', label: 'Apps', icon: 'apps', color: '#6b69d6' },
  { id: 'account', label: 'Accounts', icon: 'person', color: '#2ea043' },
  { id: 'datetime', label: 'Time & language', icon: 'globe', color: '#0a7cbd' },
  { id: 'update', label: 'Windows Update', icon: 'refresh', color: '#0a68d8' },
];

const PARENT: Partial<Record<PageId, PageId>> = {
  display: 'system',
  sound: 'system',
  notifications: 'system',
  storage: 'system',
  about: 'system',
  background: 'personalization',
  colors: 'personalization',
  taskbar: 'personalization',
};

const TITLES: Record<PageId, string> = {
  system: 'System',
  display: 'Display',
  sound: 'Sound',
  notifications: 'Notifications',
  storage: 'Storage',
  about: 'About',
  bluetooth: 'Bluetooth & devices',
  network: 'Network & internet',
  personalization: 'Personalization',
  background: 'Background',
  colors: 'Colors',
  taskbar: 'Taskbar',
  apps: 'Installed apps',
  account: 'Your info',
  datetime: 'Date & time',
  update: 'Windows Update',
};

function Toggle({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`st-toggle ${on ? 'on' : ''} ${disabled ? 'disabled' : ''}`}>
      <span>{on ? 'On' : 'Off'}</span>
      <button role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}>
        <i />
      </button>
    </label>
  );
}

function Card({ icon, title, desc, children, onClick }: { icon?: string; title: string; desc?: string; children?: ReactNode; onClick?: () => void }) {
  return (
    <div className={`st-card ${onClick ? 'link' : ''}`} onClick={onClick}>
      {icon && <Glyph name={icon} size={20} className="st-card-icon" />}
      <div className="st-card-text">
        <div>{title}</div>
        {desc && <small>{desc}</small>}
      </div>
      <div className="st-card-ctl" onClick={(e) => onClick && e.stopPropagation()}>
        {children}
        {onClick && <Glyph name="chevronRight" size={12} />}
      </div>
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <select className="st-select" value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export default function Settings({ win, args }: AppProps) {
  const [page, setPage] = useState<PageId>((args.page as PageId) ?? 'system');
  const [query, setQuery] = useState('');
  const user = kernelConfig().user;

  useEffect(() => {
    if (args.page && args.page !== page) setPage(args.page as PageId);
    // eslint-disable-next-line
  }, [args.page, args._ts]);

  const go = (p: PageId) => {
    setPage(p);
    setWindowArgs(win.id, { page: p });
  };

  const matches = useMemo(
    () => (query ? (Object.entries(TITLES) as [PageId, string][]).filter(([, t]) => t.toLowerCase().includes(query.toLowerCase())) : []),
    [query],
  );

  const top = PARENT[page] ?? page;

  return (
    <div className="st">
      <aside className="st-side">
        <div className="st-user">
          <span className="st-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span>
          <div>
            <b>{user.displayName}</b>
            <small>Local Account</small>
          </div>
        </div>
        <div className="st-search">
          <input placeholder="Find a setting" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Glyph name="search" size={14} />
          {matches.length > 0 && (
            <div className="st-search-results">
              {matches.map(([id, t]) => (
                <button
                  key={id}
                  onClick={() => {
                    go(id);
                    setQuery('');
                  }}
                >
                  <Glyph name="settings" size={14} /> {t}
                </button>
              ))}
            </div>
          )}
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={`st-nav ${top === n.id ? 'on' : ''}`} onClick={() => go(n.id)}>
              <span className="st-nav-icon" style={{ color: n.color }}>
                <Glyph name={n.icon} size={16} />
              </span>
              {n.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="st-main">
        <h1 className="st-title">
          {PARENT[page] ? (
            <>
              <button className="st-crumb" onClick={() => go(PARENT[page]!)}>
                {TITLES[PARENT[page]!]}
              </button>
              <Glyph name="chevronRight" size={14} /> {TITLES[page]}
            </>
          ) : (
            TITLES[page]
          )}
        </h1>
        <div className="st-page">
          <Page id={page} go={go} />
        </div>
      </main>
    </div>
  );
}

function Page({ id, go }: { id: PageId; go: (p: PageId) => void }) {
  switch (id) {
    case 'system':
      return <SystemHome go={go} />;
    case 'display':
      return <Display />;
    case 'sound':
      return <Sound />;
    case 'notifications':
      return <Notifications />;
    case 'storage':
      return <Storage />;
    case 'about':
      return <About />;
    case 'bluetooth':
      return <Bluetooth />;
    case 'network':
      return <Network />;
    case 'personalization':
      return <PersonalizationHome go={go} />;
    case 'background':
      return <Background />;
    case 'colors':
      return <Colors />;
    case 'taskbar':
      return <TaskbarPage />;
    case 'apps':
      return <Apps />;
    case 'account':
      return <Account />;
    case 'datetime':
      return <DateTime />;
    case 'update':
      return <Update />;
  }
}

function SystemHome({ go }: { go: (p: PageId) => void }) {
  const [host] = useSetting('win.hostname', 'DESKTOP');
  return (
    <>
      <div className="st-hero">
        <div className="st-hero-pc">{AppIcons.thispc(72)}</div>
        <div>
          <b>{host}</b>
          <small>SimuOS Virtual PC</small>
          <button className="st-link" onClick={() => go('about')}>
            Rename
          </button>
        </div>
      </div>
      <Card icon="display" title="Display" desc="Brightness, night light" onClick={() => go('display')} />
      <Card icon="volume" title="Sound" desc="Volume levels, output" onClick={() => go('sound')} />
      <Card icon="bell" title="Notifications" desc="Alerts from apps and system, do not disturb" onClick={() => go('notifications')} />
      <Card icon="storage" title="Storage" desc="Storage space, drives" onClick={() => go('storage')} />
      <Card icon="info" title="About" desc="Device specifications, rename PC" onClick={() => go('about')} />
    </>
  );
}

function Display() {
  const [b, setB] = useSetting('win.brightness', 100);
  const [night, setNight] = useSetting('win.nightLight', false);
  return (
    <>
      <div className="st-section">Brightness & color</div>
      <Card icon="sun" title="Brightness" desc="Adjust the brightness of the built-in display">
        <div style={{ width: 200 }}>
          <Slider min={20} value={b} onChange={setB} />
        </div>
      </Card>
      <Card icon="moon" title="Night light" desc="Use warmer colors to help block blue light">
        <Toggle on={night} onChange={setNight} />
      </Card>
      <div className="st-section">Scale & layout</div>
      <Card icon="display" title="Display resolution" desc="Matches your browser window">
        <span className="st-muted">
          {innerWidth} × {innerHeight}
        </span>
      </Card>
    </>
  );
}

function Sound() {
  const [v, setV] = useSetting('win.volume', 60);
  return (
    <>
      <div className="st-section">Output</div>
      <Card icon="volume" title="Speakers" desc="SimuOS High Definition Audio" />
      <Card icon={v ? 'volume' : 'mute'} title="Volume">
        <div style={{ width: 220 }}>
          <Slider value={v} onChange={setV} />
        </div>
        <span className="st-muted" style={{ width: 28, textAlign: 'right' }}>
          {v}
        </span>
      </Card>
    </>
  );
}

function Notifications() {
  const dnd = useNotifications((s) => s.dnd);
  return (
    <>
      <Card icon="bellOff" title="Do not disturb" desc="Notifications will go directly to notification center">
        <Toggle on={dnd} onChange={setDnd} />
      </Card>
    </>
  );
}

function Storage() {
  const QUOTA = 64 * 1024 * 1024;
  fs.useVfs((s) => s.rev);
  const used = useSyncStatus((s) => s.bytesUsed);
  const cats = (['Documents', 'Pictures', 'Desktop', 'Downloads', 'Music', 'Videos'] as const).map((n) => {
    const d = specialDir(n);
    return { name: n, size: d ? fs.sizeOf(d) : 0 };
  });
  const trash = fs.trashDir();
  const trashSize = trash ? fs.sizeOf(trash) : 0;
  const total = Math.max(used, fs.sizeOf(fs.getNode(fs.ROOT_ID)!));
  const sys = Math.max(0, total - cats.reduce((a, c) => a + c.size, 0) - trashSize);
  const max = Math.max(1, ...cats.map((c) => c.size), trashSize, sys);
  return (
    <>
      <div className="st-card st-storage">
        <div className="st-storage-head">
          <b>Local Disk (C:)</b>
          <span>
            {fmtSize(total)} used · {fmtSize(QUOTA - total)} free
          </span>
        </div>
        <div className="st-bar">
          <i style={{ width: `${Math.max(1, (total / QUOTA) * 100)}%` }} />
        </div>
      </div>
      {cats.map((c) => (
        <Card key={c.name} icon="storage" title={c.name} desc={fmtSize(c.size)}>
          <div className="st-bar small">
            <i style={{ width: `${(c.size / max) * 100}%` }} />
          </div>
        </Card>
      ))}
      <Card icon="system" title="System & reserved" desc={fmtSize(sys)} />
      <Card icon="delete" title="Recycle Bin" desc={fmtSize(trashSize)}>
        <button className="w11-btn" disabled={!trash || !fs.listDir(trash.id).length} onClick={() => trash && void deleteNodes(fs.listDir(trash.id).map((n) => n.id), true)}>
          Empty
        </button>
      </Card>
    </>
  );
}

function About() {
  const [host, setHost] = useSetting('win.hostname', 'DESKTOP');
  const [edit, setEdit] = useState<string | null>(null);
  const ua = navigator.userAgent;
  const rows: [string, string][] = [
    ['Device name', host],
    ['Processor', `${navigator.hardwareConcurrency ?? 4}-core virtual CPU`],
    ['Installed RAM', `${(navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8} GB`],
    ['System type', '64-bit operating system, x64-based processor (simulated)'],
    ['Host browser', ua.split(') ').pop() ?? ua],
  ];
  return (
    <>
      <div className="st-card st-about-head">
        {AppIcons.thispc(48)}
        <div className="st-card-text">
          <div>{host}</div>
          <small>SimuOS Virtual PC</small>
        </div>
        {edit === null ? (
          <button className="w11-btn" onClick={() => setEdit(host)}>
            Rename this PC
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="st-input" value={edit} autoFocus onChange={(e) => setEdit(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 15))} />
            <button className="w11-btn accent" disabled={!edit} onClick={() => (setHost(edit!), setEdit(null))}>
              Save
            </button>
            <button className="w11-btn" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </div>
        )}
      </div>
      <div className="st-section">Device specifications</div>
      <div className="st-card st-table">
        {rows.map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <span>{v}</span>
          </div>
        ))}
      </div>
      <div className="st-section">Windows specifications</div>
      <div className="st-card st-table">
        {[
          ['Edition', 'Windows 11 Pro (SimuOS)'],
          ['Version', '23H2'],
          ['OS build', '22631.simu'],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <span>{v}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Bluetooth() {
  const [bt, setBt] = useSetting('win.bluetooth', true);
  const [air] = useSetting('win.airplane', false);
  return (
    <>
      <Card icon="bluetooth" title="Bluetooth" desc={bt && !air ? 'Discoverable as SimuOS PC' : 'Off'}>
        <Toggle on={bt && !air} disabled={air} onChange={setBt} />
      </Card>
      <div className="st-section">Devices</div>
      <Card icon="volume" title="Simu Headphones" desc={bt && !air ? 'Paired' : 'Not connected'} />
      <Card icon="text" title="Simu Keyboard" desc="Connected" />
    </>
  );
}

function Network() {
  const [wifi, setWifi] = useSetting('win.wifi', true);
  const [air, setAir] = useSetting('win.airplane', false);
  return (
    <>
      <div className="st-card st-hero small">
        <Glyph name="wifi" size={36} />
        <div>
          <b>{air ? 'Airplane mode' : wifi ? 'SimuNet' : 'Not connected'}</b>
          <small>{air ? 'Wireless communication is off' : wifi ? 'Connected, secured' : 'Wi-Fi is turned off'}</small>
        </div>
      </div>
      <Card icon="wifi" title="Wi-Fi" desc="Connect, manage known networks">
        <Toggle on={wifi && !air} disabled={air} onChange={setWifi} />
      </Card>
      <Card icon="airplane" title="Airplane mode" desc="Stop wireless communication">
        <Toggle on={air} onChange={setAir} />
      </Card>
    </>
  );
}

function usePreview() {
  const [bg] = useSetting<{ type: string; value: string } | undefined>('win.wallpaper', undefined);
  return wallpaperCss(bg, (id) => fs.getNode(id)?.content ?? null);
}

function Preview() {
  const css = usePreview();
  const [theme] = useSetting('win.theme', 'light');
  return (
    <div className="st-preview" style={{ background: css }}>
      <div className={`st-preview-win ${theme}`}>
        <i />
        <span>Aa</span>
      </div>
      <div className={`st-preview-tb ${theme}`} />
    </div>
  );
}

function PersonalizationHome({ go }: { go: (p: PageId) => void }) {
  const [theme, setTheme] = useSetting('win.theme', 'light');
  const [, setWp] = useSetting('win.wallpaper', {});
  return (
    <>
      <div className="st-person-top">
        <Preview />
        <div className="st-themes">
          <div className="st-section" style={{ marginTop: 0 }}>
            Select a theme to apply
          </div>
          <div className="st-theme-grid">
            {[
              { t: 'light', w: 'bloom-light', label: 'Windows (light)' },
              { t: 'dark', w: 'bloom-dark', label: 'Windows (dark)' },
              { t: 'dark', w: 'glow', label: 'Glow' },
              { t: 'light', w: 'sunrise', label: 'Sunrise' },
              { t: 'dark', w: 'waves', label: 'Captured motion' },
              { t: 'light', w: 'meadow', label: 'Meadow' },
            ].map((x) => (
              <button
                key={x.w}
                className={`st-theme ${theme === x.t ? '' : ''}`}
                title={x.label}
                style={{ background: WALLPAPERS.find((w) => w.id === x.w)!.css }}
                onClick={() => {
                  setTheme(x.t);
                  setWp({ type: 'preset', value: x.w });
                }}
              >
                <span className={x.t} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <Card icon="wallpaper" title="Background" desc="Background image, color, slideshow" onClick={() => go('background')} />
      <Card icon="palette" title="Colors" desc="Accent color, transparency effects, color theme" onClick={() => go('colors')} />
      <Card icon="taskbar" title="Taskbar" desc="Taskbar behaviors, alignment" onClick={() => go('taskbar')} />
      <Card icon="moon" title="Choose your mode">
        <Seg value={theme} options={[['light', 'Light'], ['dark', 'Dark']]} onChange={setTheme} />
      </Card>
    </>
  );
}

function Background() {
  const [bg, setBg] = useSetting<{ type: string; value: string }>('win.wallpaper', { type: 'preset', value: 'bloom-light' });
  const pics = specialDir('Pictures');
  const userImages = fs.useDir(pics?.id).filter((n) => n.kind === 'file' && n.content?.startsWith('data:image'));
  const type = bg.type === 'solid' ? 'solid' : 'picture';
  return (
    <>
      <Preview />
      <Card icon="wallpaper" title="Personalize your background">
        <Seg
          value={type}
          options={[
            ['picture', 'Picture'],
            ['solid', 'Solid color'],
          ]}
          onChange={(v) => setBg(v === 'solid' ? { type: 'solid', value: SOLID_COLORS[0] } : { type: 'preset', value: 'bloom-light' })}
        />
      </Card>
      {type === 'picture' ? (
        <div className="st-card st-col">
          <div>Recent images</div>
          <div className="st-wp-grid">
            {WALLPAPERS.map((w) => (
              <button
                key={w.id}
                className={`st-wp ${bg.type === 'preset' && bg.value === w.id ? 'on' : ''}`}
                style={{ background: w.css }}
                title={w.name}
                onClick={() => setBg({ type: 'preset', value: w.id })}
              />
            ))}
            {userImages.map((n) => (
              <button
                key={n.id}
                className={`st-wp ${bg.type === 'image' && bg.value === n.id ? 'on' : ''}`}
                style={{ background: `center / cover no-repeat url("${n.content}")` }}
                title={n.name}
                onClick={() => setBg({ type: 'image', value: n.id })}
              />
            ))}
          </div>
          <div className="st-row">
            <span>Choose a photo</span>
            <button
              className="w11-btn"
              onClick={async () => {
                const r = await pickFile({ mode: 'open', startDir: pics?.id, filters: [{ label: 'Image files', exts: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'] }] });
                if (r?.nodeId) setBg({ type: 'image', value: r.nodeId });
              }}
            >
              Browse photos
            </button>
          </div>
        </div>
      ) : (
        <div className="st-card st-col">
          <div>Choose your background color</div>
          <div className="st-swatches">
            {SOLID_COLORS.map((c) => (
              <button key={c} className={`st-swatch ${bg.value === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setBg({ type: 'solid', value: c })} />
            ))}
            <label className="st-swatch custom" title="Custom color">
              <input type="color" value={bg.value.startsWith('#') ? bg.value : '#000000'} onChange={(e) => setBg({ type: 'solid', value: e.target.value })} />
              <Glyph name="plus" size={14} />
            </label>
          </div>
        </div>
      )}
    </>
  );
}

function Colors() {
  const [theme, setTheme] = useSetting('win.theme', 'light');
  const [accent, setAccent] = useSetting('win.accent', '#0067c0');
  const [tr, setTr] = useSetting('win.transparency', true);
  return (
    <>
      <Preview />
      <Card icon="moon" title="Choose your mode" desc="Change the colors that appear in Windows and your apps">
        <Seg value={theme} options={[['light', 'Light'], ['dark', 'Dark']]} onChange={setTheme} />
      </Card>
      <Card icon="view" title="Transparency effects" desc="Windows and surfaces appear translucent">
        <Toggle on={tr} onChange={setTr} />
      </Card>
      <div className="st-card st-col">
        <div>Accent color</div>
        <div className="st-swatches">
          {ACCENTS.map((c) => (
            <button key={c} className={`st-swatch ${accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setAccent(c)}>
              {accent === c && <Glyph name="check" size={14} weight={2} />}
            </button>
          ))}
          <label className="st-swatch custom" title="Custom color">
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} />
            <Glyph name="plus" size={14} />
          </label>
        </div>
      </div>
    </>
  );
}

function TaskbarPage() {
  const [align, setAlign] = useSetting('win.taskbarAlign', 'center');
  const [pins, setPins] = useSetting<string[]>('win.taskbarPins', []);
  return (
    <>
      <div className="st-section">Taskbar items</div>
      {allApps()
        .filter((a) => !a.hidden)
        .map((a) => (
          <div key={a.id} className="st-card">
            <span className="st-card-icon">{a.icon(20)}</span>
            <div className="st-card-text">
              <div>{a.name}</div>
            </div>
            <div className="st-card-ctl">
              <Toggle on={pins.includes(a.id)} onChange={(v) => setPins(v ? [...pins, a.id] : pins.filter((p) => p !== a.id))} />
            </div>
          </div>
        ))}
      <div className="st-section">Taskbar behaviors</div>
      <Card icon="taskbar" title="Taskbar alignment">
        <Seg value={align} options={[['center', 'Center'], ['left', 'Left']]} onChange={setAlign} />
      </Card>
    </>
  );
}

function Apps() {
  const [q, setQ] = useState('');
  const list = allApps()
    .filter((a) => !a.hidden && a.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <input className="st-input wide" placeholder="Search apps" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="st-muted" style={{ margin: '8px 0' }}>
        {list.length} apps found
      </div>
      {list.map((a) => (
        <div key={a.id} className="st-card">
          <span className="st-card-icon">{a.icon(24)}</span>
          <div className="st-card-text">
            <div>{a.name}</div>
            <small>SimuOS · {a.category ?? 'App'}</small>
          </div>
          <div className="st-card-ctl">
            <button className="w11-btn" onClick={() => openWindow(a.id)}>
              Open
            </button>
          </div>
        </div>
      ))}
    </>
  );
}

function Account() {
  const u = kernelConfig().user;
  return (
    <>
      <div className="st-account">
        <span className="st-avatar big">{u.displayName.slice(0, 1).toUpperCase()}</span>
        <b>{u.displayName.toUpperCase()}</b>
        <small>Local Account · @{u.username}</small>
        <small>Administrator</small>
      </div>
      <Card icon="cloud" title="Sync" desc="Your files and settings are saved to your SimuOS account automatically" />
    </>
  );
}

function DateTime() {
  const [h24, setH24] = useSetting('win.clock24', false);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <>
      <div className="st-hero small">
        <div>
          <b style={{ fontSize: 28 }}>{now.toLocaleTimeString('en-US', { hour12: !h24 })}</b>
          <small>{now.toLocaleDateString('en-US', { dateStyle: 'full' })}</small>
        </div>
      </div>
      <Card icon="clock" title="Set time automatically">
        <Toggle on onChange={() => {}} disabled />
      </Card>
      <Card icon="globe" title="Time zone">
        <span className="st-muted">{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
      </Card>
      <Card icon="clock" title="Use 24-hour clock" desc="Taskbar and lock screen">
        <Toggle on={h24} onChange={setH24} />
      </Card>
    </>
  );
}

function Update() {
  const [state, setState] = useState<'idle' | 'checking' | 'done'>('idle');
  return (
    <div className="st-card st-update">
      <Glyph name={state === 'checking' ? 'refresh' : 'check'} size={40} className={state === 'checking' ? 'spin' : ''} />
      <div className="st-card-text">
        <div style={{ fontSize: 18, fontWeight: 600 }}>{state === 'checking' ? 'Checking for updates…' : "You're up to date"}</div>
        <small>Last checked: {state === 'done' ? 'just now' : 'today'}</small>
      </div>
      <button
        className="w11-btn accent"
        disabled={state === 'checking'}
        onClick={() => {
          setState('checking');
          setTimeout(() => setState('done'), 2200);
        }}
      >
        Check for updates
      </button>
    </div>
  );
}
