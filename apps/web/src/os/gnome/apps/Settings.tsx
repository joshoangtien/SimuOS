import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppProps } from '../../../kernel/types';
import { setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { getSetting, useSetting } from '../../../kernel/settings';
import { allApps, kernelConfig } from '../../../kernel/apps';
import { setDnd, useNotifications } from '../../../kernel/notifications';
import { useSyncStatus } from '../../../kernel/sync';
import * as fs from '../../../kernel/vfs';
import { HeaderTitle } from '../shell/WindowFrame';
import { Sym, isImageName } from '../icons';
import { ACCENTS, flavor, K } from '../flavor';
import { SOLID_COLORS, WALLPAPERS, wallpaperCss, type WallpaperSetting } from '../wallpapers';
import { Switch } from '../shell/Panels';
import { SETTINGS_INDEX } from '../shell/Overview';
import { Avatar } from '../shell/LockScreen';
import { chooseFile, promptDialog } from '../ui';
import { emptyTrashConfirm, fmtSize, xdgDir } from '../fileops';
import './settings.css';

// ---------------------------------------------------------------- building blocks
function Group({ title, desc, children, suffix }: { title?: string; desc?: string; children: ReactNode; suffix?: ReactNode }) {
  return (
    <section className="st-group">
      {(title || suffix) && (
        <div className="st-group-head">
          <div>
            {title && <h3>{title}</h3>}
            {desc && <p>{desc}</p>}
          </div>
          {suffix}
        </div>
      )}
      <div className="st-list">{children}</div>
    </section>
  );
}

function Row({ title, sub, icon, children, onClick, arrow }: { title: ReactNode; sub?: ReactNode; icon?: string; children?: ReactNode; onClick?: () => void; arrow?: boolean }) {
  return (
    <div className={`st-row ${onClick ? 'clickable' : ''}`} onClick={onClick}>
      {icon && <Sym name={icon} className="st-row-icon" />}
      <div className="st-row-text">
        <span>{title}</span>
        {sub && <small>{sub}</small>}
      </div>
      <div className="st-row-suffix">
        {children}
        {arrow && <Sym name="chev-right" size={14} />}
      </div>
    </div>
  );
}

function SwitchRow({ title, sub, k, def, icon }: { title: string; sub?: string; k: string; def: boolean; icon?: string }) {
  const [v, setV] = useSetting(k, def);
  return (
    <Row title={title} sub={sub} icon={icon} onClick={() => setV(!v)}>
      <Switch checked={v} onChange={setV} />
    </Row>
  );
}

function Select<T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <select className="gn-dropdown" value={String(value)} onClick={(e) => e.stopPropagation()} onChange={(e) => onChange(options.find(([o]) => String(o) === e.target.value)![0])}>
      {options.map(([o, l]) => (
        <option key={String(o)} value={String(o)}>
          {l}
        </option>
      ))}
    </select>
  );
}

function Scale({ value, onChange, min = 0, max = 100 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <input
      className="gn-scale"
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ ['--v' as string]: `${((value - min) / (max - min)) * 100}%` }}
    />
  );
}

// ---------------------------------------------------------------- pages
function WifiPage() {
  const [wifi, setWifi] = useSetting(K.wifi, true);
  const [airplane] = useSetting(K.airplane, false);
  const [net, setNet] = useSetting('gn.wifiNet', 'SimuNet-5G');
  const nets: [string, number, boolean][] = [
    ['SimuNet-5G', 4, true],
    ['Coffee House Guest', 3, false],
    ['Library_Free', 2, false],
    ['Neighbor-2.4G', 1, true],
  ];
  if (airplane) return <div className="st-empty"><Sym name="plane" size={64} weight={1} /><b>Airplane Mode On</b><span>Turn off to use Wi-Fi</span></div>;
  return (
    <>
      <Group>
        <Row title="Wi-Fi" icon="wifi" onClick={() => setWifi(!wifi)}>
          <Switch checked={wifi} onChange={setWifi} />
        </Row>
        <Row title="Airplane Mode" sub="Disables Wi-Fi, Bluetooth and mobile broadband" icon="plane">
          <SettingSwitch k={K.airplane} def={false} />
        </Row>
      </Group>
      {wifi ? (
        <Group title="Visible Networks">
          {nets.map(([n, bars, locked]) => (
            <Row key={n} title={n} sub={net === n ? 'Connected' : undefined} icon="wifi" onClick={() => setNet(n)}>
              {locked && <Sym name="lock" size={14} />}
              <span className="st-bars">{'▂▄▆█'.slice(0, bars)}</span>
              {net === n && <Sym name="check" />}
            </Row>
          ))}
        </Group>
      ) : (
        <div className="st-empty"><Sym name="wifi-off" size={64} weight={1} /><b>Wi-Fi is Off</b><span>Turn on to connect to a wireless network</span></div>
      )}
    </>
  );
}

function SettingSwitch({ k, def }: { k: string; def: boolean }) {
  const [v, setV] = useSetting(k, def);
  return <Switch checked={v} onChange={setV} />;
}

function NetworkPage() {
  const [wired, setWired] = useSetting('gn.wired', true);
  return (
    <>
      <Group title="Wired">
        <Row title="Connected - 1000 Mb/s" sub={wired ? 'IPv4 10.0.2.15 · DNS 10.0.2.3' : 'Off'} icon="wired" onClick={() => setWired(!wired)}>
          <Switch checked={wired} onChange={setWired} />
        </Row>
      </Group>
      <Group title="VPN">
        <Row title="Not set up" icon="shield" />
      </Group>
      <Group title="Proxy">
        <Row title="Network Proxy" icon="globe">
          <span className="st-dim">Off</span>
        </Row>
      </Group>
    </>
  );
}

function BluetoothPage() {
  const [bt, setBt] = useSetting(K.bluetooth, true);
  const [connected, setConnected] = useSetting<string[]>('gn.btConnected', []);
  const host = getSetting(K.hostname, flavor().hostname);
  const devices: [string, string][] = [
    ['SimuOS Headphones', 'speaker'],
    ['Wireless Mouse', 'mouse'],
    ['Keyboard K380', 'keyboard'],
  ];
  return (
    <>
      <Group>
        <Row title="Bluetooth" icon="bluetooth" onClick={() => setBt(!bt)}>
          <Switch checked={bt} onChange={setBt} />
        </Row>
      </Group>
      {bt ? (
        <Group title="Devices" desc={`Visible as “${host}” and available for Bluetooth file transfers.`}>
          {devices.map(([d, icon]) => {
            const on = connected.includes(d);
            return (
              <Row key={d} title={d} icon={icon} sub={on ? 'Connected' : 'Not Set Up'} onClick={() => setConnected(on ? connected.filter((x) => x !== d) : [...connected, d])}>
                <span className={`st-pill ${on ? 'on' : ''}`}>{on ? 'Disconnect' : 'Connect'}</span>
              </Row>
            );
          })}
        </Group>
      ) : (
        <div className="st-empty"><Sym name="bluetooth" size={64} weight={1} /><b>Bluetooth Turned Off</b><span>Turn on to connect devices and receive file transfers</span></div>
      )}
    </>
  );
}

function DisplaysPage() {
  const [bright, setBright] = useSetting(K.brightness, 100);
  const [orient, setOrient] = useSetting('gn.orientation', 'landscape');
  const [scale, setScale] = useSetting('gn.scale', 100);
  return (
    <>
      <div className="st-display-preview">
        <div className="st-monitor">
          <span>1</span>
        </div>
        <b>Built-in display</b>
      </div>
      <Group>
        <Row title="Orientation">
          <Select value={orient} options={[['landscape', 'Landscape'], ['portrait-r', 'Portrait Right'], ['portrait-l', 'Portrait Left'], ['flipped', 'Landscape (flipped)']]} onChange={setOrient} />
        </Row>
        <Row title="Resolution" sub="The browser viewport size">
          <span className="st-dim">
            {innerWidth} × {innerHeight}
          </span>
        </Row>
        <Row title="Refresh Rate">
          <span className="st-dim">60.00 Hz</span>
        </Row>
        <Row title="Scale">
          <Select value={scale} options={[[100, '100 %'], [125, '125 %'], [150, '150 %'], [200, '200 %']]} onChange={setScale} />
        </Row>
      </Group>
      <Group title="Brightness & Night Light">
        <Row title="Brightness" icon="sun">
          <Scale value={bright} min={10} onChange={setBright} />
        </Row>
        <SwitchRow title="Night Light" sub="Makes the screen warmer to reduce eye strain" k={K.nightLight} def={false} icon="night" />
      </Group>
    </>
  );
}

function SoundPage() {
  const [vol, setVol] = useSetting(K.volume, 55);
  const [alert, setAlert] = useSetting('gn.alertVolume', 80);
  const [out, setOut] = useSetting('gn.audioOut', 'speakers');
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLevel(Math.random() * 35), 180);
    return () => clearInterval(t);
  }, []);
  return (
    <>
      <Group title="Output">
        <Row title="Output Device">
          <Select value={out} options={[['speakers', 'Speakers – Built-in Audio'], ['hdmi', 'HDMI / DisplayPort'], ['headphones', 'SimuOS Headphones']]} onChange={setOut} />
        </Row>
        <Row title="Output Volume" icon="volume">
          <Scale value={vol} onChange={setVol} />
        </Row>
        <SwitchRow title="Over-Amplification" sub="Allow volume to exceed 100%, with reduced sound quality" k="gn.overamp" def={false} />
        <Row title="Balance">
          <Scale value={50} onChange={() => {}} />
        </Row>
      </Group>
      <Group title="Input">
        <Row title="Input Device">
          <span className="st-dim">Microphone – Built-in Audio</span>
        </Row>
        <Row title="Input Level">
          <div className="st-level">
            <i style={{ width: `${level}%` }} />
          </div>
        </Row>
      </Group>
      <Group title="Sounds">
        <Row title="System Volume">
          <Scale value={alert} onChange={setAlert} />
        </Row>
      </Group>
    </>
  );
}

function PowerPage() {
  const [mode, setMode] = useSetting(K.powerMode, 'balanced');
  const [blank, setBlank] = useSetting('gn.blank', 5);
  return (
    <>
      <div className="st-battery">
        <div className="st-battery-bar">
          <i style={{ width: '87%' }} />
        </div>
        <div>
          <b>87 %</b>
          <span>Estimated 4 hours 12 minutes remaining</span>
        </div>
      </div>
      <Group title="Power Mode" desc="Affects system performance and power usage.">
        {(
          [
            ['performance', 'Performance', 'High performance and power usage.'],
            ['balanced', 'Balanced', 'Standard performance and power usage.'],
            ['power-saver', 'Power Saver', 'Reduced performance and power usage.'],
          ] as const
        ).map(([id, t, d]) => (
          <Row key={id} title={t} sub={d} onClick={() => setMode(id)}>
            <span className={`gn-radio ${mode === id ? 'on' : ''}`} />
          </Row>
        ))}
      </Group>
      <Group title="Power Saving">
        <Row title="Screen Blank">
          <Select value={blank} options={[[1, '1 minute'], [5, '5 minutes'], [15, '15 minutes'], [0, 'Never']]} onChange={setBlank} />
        </Row>
        <SwitchRow title="Automatic Suspend" sub="When on battery power" k="gn.autoSuspend" def={true} />
      </Group>
      <Group title="General">
        <SwitchRow title="Show Battery Percentage" sub="Show the exact charge level in the top bar" k={K.batteryPercent} def={false} />
      </Group>
    </>
  );
}

function MultitaskingPage() {
  return (
    <>
      <Group title="General">
        <SwitchRow title="Hot Corner" sub="Touch the top-left corner to open the Activities Overview" k={K.hotCorner} def={true} />
        <SwitchRow title="Active Screen Edges" sub="Drag windows against the top, left, and right screen edges to resize them" k="gn.edgeTiling" def={true} />
      </Group>
      <Group title="Workspaces">
        <Row title="Dynamic workspaces" sub="Automatically removes empty workspaces">
          <span className="gn-radio on" />
        </Row>
      </Group>
      <Group title="App Switching">
        <Row title="Include apps from all workspaces">
          <span className="gn-radio on" />
        </Row>
      </Group>
    </>
  );
}

function AppearancePage() {
  const [theme, setTheme] = useSetting(K.theme, 'light');
  const [accent, setAccent] = useSetting(K.accent, flavor().defaultAccent);
  const [bg, setBg] = useSetting<WallpaperSetting | undefined>(K.wallpaper, undefined);
  fs.useVfs((s) => s.rev);
  const pics = xdgDir('Pictures');
  const images = pics
    ? Object.values(fs.useVfs.getState().nodes).filter((n) => n.kind === 'file' && isImageName(n.name) && n.content?.startsWith('data:') && fs.isAncestor(pics.id, n.id))
    : [];
  const current = wallpaperCss(bg, (id) => fs.getNode(id)?.content ?? null);
  return (
    <>
      <Group title="Style">
        <div className="st-styles">
          {(['light', 'dark'] as const).map((t) => (
            <button key={t} className={`st-style ${theme === t ? 'on' : ''}`} onClick={() => setTheme(t)}>
              <span className={`st-style-prev ${t}`} style={{ background: current }}>
                <i />
                <i />
              </span>
              <span>{t === 'light' ? 'Default' : 'Dark'}</span>
            </button>
          ))}
        </div>
        <div className="st-accents-row">
          <span>Accent Color</span>
          <div className="st-accents">
            {ACCENTS.map((a) => (
              <button key={a.id} title={a.name} className={accent === a.id ? 'on' : ''} style={{ background: a.color }} onClick={() => setAccent(a.id)}>
                {accent === a.id && <Sym name="check" size={14} weight={2.2} />}
              </button>
            ))}
          </div>
        </div>
      </Group>
      <Group
        title="Background"
        suffix={
          <button
            className="gn-btn"
            onClick={async () => {
              const r = await chooseFile({ mode: 'open', title: 'Select a Picture', filters: [{ label: 'Images', exts: ['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp'] }], startDir: pics?.id });
              if (r?.nodeId) setBg({ type: 'image', value: r.nodeId });
            }}
          >
            Add Picture…
          </button>
        }
      >
        <div className="st-wps">
          {WALLPAPERS.map((w) => (
            <button key={w.id} title={w.name} className={bg?.type === 'preset' && bg.value === w.id ? 'on' : ''} style={{ background: w.css }} onClick={() => setBg({ type: 'preset', value: w.id })} />
          ))}
          {images.map((n) => (
            <button key={n.id} title={n.name} className={bg?.type === 'image' && bg.value === n.id ? 'on' : ''} style={{ background: `center / cover url("${n.content}")` }} onClick={() => setBg({ type: 'image', value: n.id })} />
          ))}
          {SOLID_COLORS.map((c) => (
            <button key={c} title={c} className={bg?.type === 'color' && bg.value === c ? 'on' : ''} style={{ background: c }} onClick={() => setBg({ type: 'color', value: c })} />
          ))}
        </div>
      </Group>
    </>
  );
}

function DesktopPage() {
  const [size, setSize] = useSetting(K.desktopIconSize, 'normal');
  const [dockSize, setDockSize] = useSetting(K.dockSize, 48);
  const [pos, setPos] = useSetting(K.dockPosition, 'left');
  return (
    <>
      <Group title="Desktop Icons">
        <SwitchRow title="Show Desktop Icons" sub="Home folder and items in ~/Desktop" k={K.desktopIcons} def={true} />
        <Row title="Size">
          <Select value={size} options={[['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']]} onChange={setSize} />
        </Row>
      </Group>
      <Group title="Dock">
        <SwitchRow title="Auto-hide the Dock" sub="The dock hides and appears when the pointer touches the screen edge" k={K.dockAutohide} def={false} />
        <Row title="Icon Size">
          <Scale value={dockSize} min={32} max={64} onChange={(v) => setDockSize(Math.round(v / 4) * 4)} />
          <span className="st-dim st-num">{dockSize}</span>
        </Row>
        <Row title="Position on Screen">
          <Select value={pos} options={[['left', 'Left'], ['bottom', 'Bottom']]} onChange={setPos} />
        </Row>
        <SwitchRow title="Show Trash" k={K.dockTrash} def={true} />
      </Group>
    </>
  );
}

function AppsPage() {
  const apps = allApps().filter((a) => !a.hidden);
  return (
    <>
      <Group title="Default Apps">
        <Row title="Web">
          <span className="st-dim">Firefox</span>
        </Row>
        <Row title="Text">
          <span className="st-dim">Text Editor</span>
        </Row>
        <Row title="Photos">
          <span className="st-dim">Image Viewer</span>
        </Row>
        <Row title="Folders">
          <span className="st-dim">Files</span>
        </Row>
      </Group>
      <Group title="Installed Apps">
        {apps.map((a) => (
          <div key={a.id} className="st-row">
            <span className="st-row-appicon">{a.icon(32)}</span>
            <div className="st-row-text">
              <span>{a.name}</span>
              <small>{a.fileTypes?.length ? `Opens ${a.fileTypes.slice(0, 5).map((e) => '.' + e).join(', ')}${a.fileTypes.length > 5 ? '…' : ''}` : a.category}</small>
            </div>
          </div>
        ))}
      </Group>
    </>
  );
}

function NotificationsPage() {
  const dnd = useNotifications((s) => s.dnd);
  return (
    <>
      <Group>
        <Row title="Do Not Disturb" sub="Hides notification banners" icon="bell-off" onClick={() => setDnd(!dnd)}>
          <Switch checked={dnd} onChange={setDnd} />
        </Row>
        <SwitchRow title="Lock Screen Notifications" sub="Show notifications on the lock screen" k="gn.lockNotifs" def={true} />
      </Group>
      <Group title="Apps">
        {allApps()
          .filter((a) => !a.hidden)
          .map((a) => (
            <div key={a.id} className="st-row">
              <span className="st-row-appicon">{a.icon(28)}</span>
              <div className="st-row-text">
                <span>{a.name}</span>
              </div>
              <span className="st-dim">On</span>
            </div>
          ))}
      </Group>
    </>
  );
}

function PrivacyPage() {
  const trash = fs.trashDir();
  const count = fs.useDir(trash?.id).length;
  return (
    <>
      <Group title="Screen Lock">
        <SwitchRow title="Automatic Screen Lock" sub="Locks the screen after it blanks" k="gn.autoLock" def={true} />
        <SwitchRow title="Lock Screen Notifications" k="gn.lockNotifs" def={true} />
      </Group>
      <Group title="File History & Trash">
        <SwitchRow title="File History" sub="Remember recently used files in Files and the overview" k="gn.fileHistory" def={true} />
        <SwitchRow title="Automatically Delete Trash Content" k="gn.autoTrash" def={false} />
        <Row title="Empty Trash…" sub={count ? `${count} items in the Trash` : 'The Trash is empty'} onClick={() => void emptyTrashConfirm()} arrow />
      </Group>
      <Group title="Location">
        <SwitchRow title="Location Services" sub="Apps cannot access your real location in SimuOS" k="gn.location" def={false} />
      </Group>
    </>
  );
}

function KeyboardPage() {
  const rows: [string, string][] = [
    ['Activities overview', 'Super'],
    ['Show all apps', 'Super + A'],
    ['Open Terminal', 'Ctrl + Alt + T'],
    ['Open home folder', 'Super + E'],
    ['Switch windows', 'Alt + Tab'],
    ['Close window', 'Alt + F4'],
    ['Maximize / restore', 'Super + ↑ / ↓'],
    ['Tile left / right', 'Super + ← / →'],
    ['Hide all windows', 'Super + D'],
    ['Hide window', 'Super + H'],
    ['Lock screen', 'Super + L'],
    ['Notification list', 'Super + V'],
    ['Quick settings', 'Super + S'],
    ['Log out', 'Ctrl + Alt + Delete'],
    ['System Monitor', 'Ctrl + Shift + Esc'],
    ['Take a screenshot', 'Print'],
  ];
  return (
    <>
      <Group title="Input Sources">
        <Row title="English (US)" icon="keyboard" />
      </Group>
      <Group title="Keyboard Shortcuts" desc="Super is the Windows/⌘ key. Enter full screen from Quick Settings so the browser passes it through.">
        {rows.map(([a, k]) => (
          <Row key={a} title={a}>
            <span className="st-keys">{k}</span>
          </Row>
        ))}
      </Group>
    </>
  );
}

function DateTimePage() {
  const [h24, setH24] = useSetting(K.clock24, true);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <>
      <Group>
        <Row title="Automatic Date & Time" sub="Requires internet access">
          <Switch checked onChange={() => {}} disabled />
        </Row>
        <Row title="Automatic Time Zone">
          <Switch checked onChange={() => {}} disabled />
        </Row>
        <Row title="Date & Time">
          <span className="st-dim">{new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </Row>
        <Row title="Time Zone">
          <span className="st-dim">{tz}</span>
        </Row>
        <Row title="Time Format">
          <Select value={h24 ? '24' : '12'} options={[['24', '24-hour'], ['12', 'AM / PM']]} onChange={(v) => setH24(v === '24')} />
        </Row>
      </Group>
      <Group title="Clock & Calendar">
        <SwitchRow title="Week Day" sub="Show the day of the week in the top bar" k={K.clockWeekday} def={false} />
      </Group>
    </>
  );
}

function UsersPage() {
  const u = kernelConfig().user;
  return (
    <>
      <div className="st-user-head">
        <Avatar name={u.displayName} size={96} />
        <b>{u.displayName}</b>
        <span>Administrator</span>
      </div>
      <Group>
        <Row title="Name">
          <span className="st-dim">{u.displayName}</span>
        </Row>
        <Row title="Username">
          <span className="st-dim">{u.username}</span>
        </Row>
        <Row title="Account Type">
          <span className="st-dim">Administrator</span>
        </Row>
        <Row title="Password" sub="Your SimuOS account password is managed from the SimuOS sign-in page" />
      </Group>
    </>
  );
}

function AboutPage() {
  const [host, setHost] = useSetting(K.hostname, flavor().hostname);
  const bytes = useSyncStatus((s) => s.bytesUsed);
  const root = fs.resolvePath('/');
  const used = bytes || (root ? fs.sizeOf(root) : 0);
  const f = flavor();
  const gpu = useMemo(() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return (ext && gl?.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || 'Software rendering';
    } catch {
      return 'Unknown';
    }
  }, []);
  const mem = ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) + ' GiB';
  return (
    <>
      <div className="st-about-head">
        <span className="st-about-logo" style={{ color: f.logoColor }}>
          <svg width="96" height="96" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" strokeWidth="7" />
            {[0, 120, 240].map((a) => (
              <circle key={a} cx={32 + Math.cos((a * Math.PI) / 180) * 26} cy={32 + Math.sin((a * Math.PI) / 180) * 26} r="6" fill="currentColor" />
            ))}
          </svg>
        </span>
        <b>
          {f.prettyName} {f.version}
        </b>
      </div>
      <Group>
        <Row
          title="Device Name"
          onClick={async () => {
            const v = await promptDialog('Rename Device', 'The device name is used to identify this computer on networks.', host, 'Rename');
            if (v && /^[a-zA-Z0-9-]{1,63}$/.test(v.trim())) setHost(v.trim());
          }}
          arrow
        >
          <span className="st-dim">{host}</span>
        </Row>
      </Group>
      <Group>
        <Row title="Hardware Model">
          <span className="st-dim">SimuOS Virtual Machine</span>
        </Row>
        <Row title="Memory">
          <span className="st-dim">{mem}</span>
        </Row>
        <Row title="Processor">
          <span className="st-dim">{navigator.hardwareConcurrency ?? 4} × Virtual CPU</span>
        </Row>
        <Row title="Graphics">
          <span className="st-dim st-ellipsis">{String(gpu)}</span>
        </Row>
        <Row title="Disk Capacity" sub={`${fmtSize(used)} used of 64 MB`}>
          <div className="st-level wide">
            <i style={{ width: `${Math.max(1, (used / (64 * 1024 * 1024)) * 100)}%` }} />
          </div>
        </Row>
      </Group>
      <Group>
        <Row title="OS Name">
          <span className="st-dim">
            {f.prettyName} {f.version}
          </span>
        </Row>
        <Row title="OS Type">
          <span className="st-dim">64-bit</span>
        </Row>
        <Row title="GNOME Version">
          <span className="st-dim">{f.gnome} (simulated)</span>
        </Row>
        <Row title="Windowing System">
          <span className="st-dim">Wayland</span>
        </Row>
        <Row title="Kernel Version">
          <span className="st-dim">Linux {f.kernel}</span>
        </Row>
      </Group>
    </>
  );
}

// ---------------------------------------------------------------- shell
const SECTIONS: { id: string; title: string; icon: string; color: string; page: () => ReactNode; sep?: boolean }[] = [
  { id: 'wifi', title: 'Wi-Fi', icon: 'wifi', color: '#3584e4', page: () => <WifiPage /> },
  { id: 'network', title: 'Network', icon: 'network', color: '#3584e4', page: () => <NetworkPage /> },
  { id: 'bluetooth', title: 'Bluetooth', icon: 'bluetooth', color: '#3584e4', page: () => <BluetoothPage />, sep: true },
  { id: 'displays', title: 'Displays', icon: 'display', color: '#e66100', page: () => <DisplaysPage /> },
  { id: 'sound', title: 'Sound', icon: 'volume', color: '#e66100', page: () => <SoundPage /> },
  { id: 'power', title: 'Power', icon: 'battery', color: '#e66100', page: () => <PowerPage /> },
  { id: 'multitasking', title: 'Multitasking', icon: 'tab', color: '#e66100', page: () => <MultitaskingPage />, sep: true },
  { id: 'appearance', title: 'Appearance', icon: 'palette', color: '#9141ac', page: () => <AppearancePage /> },
  { id: 'desktop', title: 'Ubuntu Desktop', icon: 'dock', color: '#9141ac', page: () => <DesktopPage /> },
  { id: 'apps', title: 'Apps', icon: 'apps2', color: '#9141ac', page: () => <AppsPage /> },
  { id: 'notifications', title: 'Notifications', icon: 'bell', color: '#9141ac', page: () => <NotificationsPage /> },
  { id: 'privacy', title: 'Privacy & Security', icon: 'shield', color: '#9141ac', page: () => <PrivacyPage />, sep: true },
  { id: 'keyboard', title: 'Keyboard', icon: 'keyboard', color: '#5e5c64', page: () => <KeyboardPage />, sep: true },
  { id: 'datetime', title: 'Date & Time', icon: 'clock', color: '#26a269', page: () => <DateTimePage /> },
  { id: 'users', title: 'Users', icon: 'user', color: '#26a269', page: () => <UsersPage /> },
  { id: 'about', title: 'About', icon: 'info', color: '#26a269', page: () => <AboutPage /> },
];

export default function Settings({ win, args }: AppProps) {
  const [page, setPage] = useState<string>(() => (SECTIONS.some((s) => s.id === args.page) ? (args.page as string) : 'wifi'));
  const [q, setQ] = useState('');

  // Re-navigate when another app asks for a specific page.
  useEffect(() => {
    if (args.page && SECTIONS.some((s) => s.id === args.page)) setPage(args.page as string);
  }, [args.page, args._ts]);

  const cur = SECTIONS.find((s) => s.id === page)!;
  useEffect(() => {
    setWindowTitle(win.id, cur.title);
    setWindowArgs(win.id, { page });
  }, [cur.title, page, win.id]);

  const list = q
    ? SECTIONS.filter((s) => {
        const kw = SETTINGS_INDEX.find(([id]) => id === s.id)?.[2] ?? '';
        return s.title.toLowerCase().includes(q.toLowerCase()) || kw.includes(q.toLowerCase());
      })
    : SECTIONS;

  return (
    <div className="st">
      <HeaderTitle>
        <span className="gn-hb-title-text">{cur.title}</span>
      </HeaderTitle>
      <nav className="st-side">
        <div className="st-search">
          <Sym name="search" size={14} />
          <input placeholder="Search settings" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="st-side-list">
          {list.map((s) => (
            <div key={s.id}>
              <button className={`st-side-item ${s.id === page ? 'on' : ''}`} onClick={() => setPage(s.id)}>
                <span className="st-side-icon" style={{ background: s.color }}>
                  <Sym name={s.icon} size={14} weight={1.6} />
                </span>
                {s.title}
              </button>
              {s.sep && !q && <div className="st-side-sep" />}
            </div>
          ))}
        </div>
      </nav>
      <main className="st-main">
        <div className="st-page" key={page}>
          {cur.page()}
        </div>
      </main>
    </div>
  );
}
