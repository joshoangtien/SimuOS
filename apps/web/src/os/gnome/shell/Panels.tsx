import { useState, type ReactNode } from 'react';
import { useSetting } from '../../../kernel/settings';
import { openWindow } from '../../../kernel/windows';
import { clearNotifications, dismissNotification, setDnd, useNotifications } from '../../../kernel/notifications';
import { getApp } from '../../../kernel/apps';
import { kernelConfig } from '../../../kernel/apps';
import { K } from '../flavor';
import { Sym } from '../icons';
import { closePanels, openMenu } from '../ui';
import { useClock } from './useClock';
import { volumeIcon } from './TopBar';

export type PowerAction = 'suspend' | 'restart' | 'poweroff' | 'logout' | 'lock';

// ---------------------------------------------------------------- quick settings
function Toggle({ icon, label, sub, on, onClick, onMore }: { icon: string; label: string; sub?: string; on: boolean; onClick: () => void; onMore?: () => void }) {
  return (
    <div className={`gn-qs-toggle ${on ? 'on' : ''} ${onMore ? 'has-more' : ''}`}>
      <button className="gn-qs-main" onClick={onClick}>
        <Sym name={icon} size={16} />
        <span className="gn-qs-text">
          <b>{label}</b>
          {sub && <small>{sub}</small>}
        </span>
      </button>
      {onMore && (
        <button className="gn-qs-more" onClick={onMore} title="More">
          <Sym name="chev-right" size={14} />
        </button>
      )}
    </div>
  );
}

export function Slider({ icon, value, onChange, onIcon }: { icon: string; value: number; onChange: (v: number) => void; onIcon?: () => void }) {
  return (
    <div className="gn-qs-slider">
      <button className="gn-qs-slider-icon" onClick={onIcon}>
        <Sym name={icon} size={16} />
      </button>
      <input type="range" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ ['--v' as string]: `${value}%` }} />
    </div>
  );
}

export function QuickSettings({ onPower, onFullscreen, onScreenshot }: { onPower: (a: PowerAction) => void; onFullscreen: () => void; onScreenshot: () => void }) {
  const [wifi, setWifi] = useSetting(K.wifi, true);
  const [bt, setBt] = useSetting(K.bluetooth, true);
  const [airplane, setAirplane] = useSetting(K.airplane, false);
  const [night, setNight] = useSetting(K.nightLight, false);
  const [theme, setTheme] = useSetting(K.theme, 'light');
  const [mode, setMode] = useSetting(K.powerMode, 'balanced');
  const [volume, setVolume] = useSetting(K.volume, 55);
  const [bright, setBright] = useSetting(K.brightness, 100);
  const [lastVol, setLastVol] = useState(55);
  const fs = !!document.fullscreenElement;
  const modes = ['performance', 'balanced', 'power-saver'];
  const modeName = (m: string) => (m === 'power-saver' ? 'Power Saver' : m[0].toUpperCase() + m.slice(1));

  return (
    <div className="gn-panel gn-qs" onPointerDown={(e) => e.stopPropagation()}>
      <div className="gn-qs-top">
        <span className="gn-qs-battery">
          <Sym name="battery" size={16} /> 87 %
        </span>
        <div className="gn-qs-topbtns">
          <button className="gn-round" title="Take Screenshot" onClick={() => (closePanels(), onScreenshot())}>
            <Sym name="camera" />
          </button>
          <button className="gn-round" title="Settings" onClick={() => (closePanels(), openWindow('settings'))}>
            <Sym name="settings" />
          </button>
          <button className="gn-round" title="Lock Screen" onClick={() => onPower('lock')}>
            <Sym name="lock" />
          </button>
          <button
            className="gn-round"
            title="Power Off / Log Out"
            onClick={(e) =>
              openMenu({ clientX: e.currentTarget.getBoundingClientRect().left, clientY: e.currentTarget.getBoundingClientRect().bottom + 6 }, [
                { label: 'Suspend', onClick: () => onPower('suspend') },
                { label: 'Restart…', onClick: () => onPower('restart') },
                { label: 'Power Off…', onClick: () => onPower('poweroff') },
                { separator: true },
                { label: 'Log Out…', onClick: () => onPower('logout') },
              ])
            }
          >
            <Sym name="power" />
          </button>
        </div>
      </div>
      <Slider
        icon={volumeIcon(volume)}
        value={volume}
        onChange={setVolume}
        onIcon={() => {
          if (volume) {
            setLastVol(volume);
            setVolume(0);
          } else setVolume(lastVol || 50);
        }}
      />
      <Slider icon="sun" value={bright} onChange={(v) => setBright(Math.max(10, v))} />
      <div className="gn-qs-grid">
        <Toggle icon={wifi && !airplane ? 'wifi' : 'wifi-off'} label="Wi-Fi" sub={wifi && !airplane ? 'SimuNet-5G' : undefined} on={wifi && !airplane} onClick={() => setWifi(!wifi)} onMore={() => (closePanels(), openWindow('settings', { page: 'wifi' }))} />
        <Toggle icon="bluetooth" label="Bluetooth" sub={bt && !airplane ? 'On' : undefined} on={bt && !airplane} onClick={() => setBt(!bt)} onMore={() => (closePanels(), openWindow('settings', { page: 'bluetooth' }))} />
        <Toggle icon="power-mode" label="Power Mode" sub={modeName(mode)} on={mode !== 'balanced'} onClick={() => setMode(modes[(modes.indexOf(mode) + 1) % modes.length])} />
        <Toggle icon="night" label="Night Light" on={night} onClick={() => setNight(!night)} />
        <Toggle icon="dark" label="Dark Style" on={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
        <Toggle icon="plane" label="Airplane Mode" on={airplane} onClick={() => setAirplane(!airplane)} />
        <Toggle icon="display" label="Full Screen" sub={fs ? 'Super key captured' : undefined} on={fs} onClick={onFullscreen} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- calendar + notifications
function MonthCalendar() {
  const today = useClock(60000);
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [sel, setSel] = useState(today.toDateString());
  const first = new Date(view);
  const offset = first.getDay(); // Sunday first
  const start = new Date(first);
  start.setDate(1 - offset);
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const shift = (m: number) => setView(new Date(view.getFullYear(), view.getMonth() + m, 1));
  return (
    <div className="gn-cal">
      <div className="gn-cal-head">
        <button className="gn-flat-btn" onClick={() => shift(-1)}>
          <Sym name="chev-left" />
        </button>
        <b>{view.toLocaleDateString('en-US', { month: 'long', year: view.getFullYear() === today.getFullYear() ? undefined : 'numeric' })}</b>
        <button className="gn-flat-btn" onClick={() => shift(1)}>
          <Sym name="chev-right" />
        </button>
      </div>
      <div className="gn-cal-grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} className="gn-cal-dow">
            {d}
          </span>
        ))}
        {days.map((d) => (
          <button
            key={d.toISOString()}
            className={[
              'gn-cal-day',
              d.getMonth() !== view.getMonth() ? 'other' : '',
              d.toDateString() === today.toDateString() ? 'today' : '',
              d.toDateString() === sel ? 'sel' : '',
              d.getDay() === 0 || d.getDay() === 6 ? 'weekend' : '',
            ].join(' ')}
            onClick={() => setSel(d.toDateString())}
          >
            {d.getDate()}
          </button>
        ))}
      </div>
    </div>
  );
}

function timeAgo(t: number) {
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function CalendarPanel() {
  const now = useClock(60000);
  const items = useNotifications((s) => s.items);
  const dnd = useNotifications((s) => s.dnd);
  const user = kernelConfig().user;
  const Card = ({ children }: { children: ReactNode }) => <div className="gn-cal-card">{children}</div>;
  return (
    <div className="gn-panel gn-calpanel" onPointerDown={(e) => e.stopPropagation()}>
      <div className="gn-calpanel-notifs">
        <div className="gn-notif-list">
          {items.length === 0 ? (
            <div className="gn-notif-empty">
              <Sym name="bell" size={56} weight={1} />
              <span>No Notifications</span>
            </div>
          ) : (
            items.map((n) => (
              <div key={n.id} className="gn-notif">
                <span className="gn-notif-icon">{getApp(n.appId)?.icon(32) ?? <Sym name="info" size={28} />}</span>
                <div className="gn-notif-text">
                  <div className="gn-notif-head">
                    <b>{n.title}</b>
                    <span>{timeAgo(n.time)}</span>
                  </div>
                  {n.body && <div className="gn-notif-body">{n.body}</div>}
                </div>
                <button className="gn-notif-close" onClick={() => dismissNotification(n.id)}>
                  <Sym name="close" size={12} weight={1.8} />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="gn-calpanel-foot">
          <label className="gn-dnd">
            Do Not Disturb
            <Switch checked={dnd} onChange={setDnd} />
          </label>
          <button className="gn-btn" disabled={!items.length} onClick={clearNotifications}>
            Clear
          </button>
        </div>
      </div>
      <div className="gn-calpanel-side">
        <div className="gn-cal-date">
          <span>{now.toLocaleDateString('en-US', { weekday: 'long' })}</span>
          <b>{now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</b>
        </div>
        <MonthCalendar />
        <Card>
          <b>World Clocks</b>
          <span>
            UTC {now.toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' })} · Tokyo{' '}
            {now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })}
          </span>
        </Card>
        <Card>
          <b>Hi, {user.displayName.split(' ')[0]}</b>
          <span>No events today</span>
        </Card>
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={`gn-switch ${checked ? 'on' : ''}`}
      onClick={(e) => {
        e.preventDefault();
        onChange(!checked);
      }}
    >
      <span />
    </button>
  );
}
