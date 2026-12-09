import { useState } from 'react';
import { useSetting } from '../../../kernel/settings';
import { clearNotifications, dismissNotification, setDnd, useNotifications } from '../../../kernel/notifications';
import { getApp } from '../../../kernel/apps';
import { openWindow } from '../../../kernel/windows';
import { Glyph } from '../icons';
import { closePanels } from '../ui';
import { useClock } from './useClock';

function Tile({ icon, label, on, onClick, disabled }: { icon: string; label: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="w11-qs-tilewrap">
      <button className={`w11-qs-tile ${on ? 'on' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={on}>
        <Glyph name={icon} size={16} />
      </button>
      <span>{label}</span>
    </div>
  );
}

export function Slider({ value, onChange, min = 0, max = 100, icon }: { value: number; onChange: (v: number) => void; min?: number; max?: number; icon?: string }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="w11-slider-row">
      {icon && <Glyph name={icon} size={16} />}
      <input
        type="range"
        className="w11-slider"
        min={min}
        max={max}
        value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function QuickSettings({ onFullscreen }: { onFullscreen: () => void }) {
  const [wifi, setWifi] = useSetting('win.wifi', true);
  const [bt, setBt] = useSetting('win.bluetooth', true);
  const [airplane, setAirplane] = useSetting('win.airplane', false);
  const [saver, setSaver] = useSetting('win.batterySaver', false);
  const [night, setNight] = useSetting('win.nightLight', false);
  const [theme, setTheme] = useSetting('win.theme', 'light');
  const [brightness, setBrightness] = useSetting('win.brightness', 100);
  const [volume, setVolume] = useSetting('win.volume', 60);
  const fs = !!document.fullscreenElement;

  return (
    <div className="w11-qs w11-panel acrylic">
      <div className="w11-qs-grid">
        <Tile icon="wifi" label={airplane ? 'Wi-Fi' : wifi ? 'SimuNet' : 'Wi-Fi'} on={wifi && !airplane} disabled={airplane} onClick={() => setWifi(!wifi)} />
        <Tile icon="bluetooth" label="Bluetooth" on={bt && !airplane} disabled={airplane} onClick={() => setBt(!bt)} />
        <Tile icon="airplane" label="Airplane mode" on={airplane} onClick={() => setAirplane(!airplane)} />
        <Tile icon="battSaver" label="Battery saver" on={saver} onClick={() => setSaver(!saver)} />
        <Tile icon="moon" label="Dark mode" on={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
        <Tile icon="sun" label="Night light" on={night} onClick={() => setNight(!night)} />
        <Tile icon="fullscreen" label="Full screen" on={fs} onClick={onFullscreen} />
        <Tile icon="accessibility" label="Accessibility" on={false} onClick={() => (closePanels(), openWindow('settings', { page: 'display' }))} />
        <Tile icon="bellOff" label="Do not disturb" on={useNotifications((s) => s.dnd)} onClick={() => setDnd(!useNotifications.getState().dnd)} />
      </div>
      <Slider icon="sun" min={20} value={brightness} onChange={setBrightness} />
      <Slider icon={volume === 0 ? 'mute' : 'volume'} value={volume} onChange={setVolume} />
      <div className="w11-qs-foot">
        <span>
          <Glyph name="battery" size={16} /> {saver ? '64%' : '82%'}
        </span>
        <button className="w11-icon-btn" title="All settings" onClick={() => (closePanels(), openWindow('settings'))}>
          <Glyph name="settings" size={16} />
        </button>
      </div>
    </div>
  );
}

function Calendar() {
  const now = useClock(60000);
  const [offset, setOffset] = useState(0);
  const view = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const first = view.getDay();
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const prevDays = new Date(view.getFullYear(), view.getMonth(), 0).getDate();
  const cells: { d: number; cur: boolean; today: boolean }[] = [];
  for (let i = first - 1; i >= 0; i--) cells.push({ d: prevDays - i, cur: false, today: false });
  for (let d = 1; d <= days; d++)
    cells.push({ d, cur: true, today: offset === 0 && d === now.getDate() });
  while (cells.length % 7 || cells.length < 42) cells.push({ d: cells.length - first - days + 1, cur: false, today: false });

  return (
    <div className="w11-cal">
      <div className="w11-cal-today">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      <div className="w11-cal-head">
        <span>{view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
        <div>
          <button className="w11-icon-btn" onClick={() => setOffset(offset - 1)}>
            <Glyph name="chevronUp" size={12} />
          </button>
          <button className="w11-icon-btn" onClick={() => setOffset(offset + 1)}>
            <Glyph name="chevronDown" size={12} />
          </button>
        </div>
      </div>
      <div className="w11-cal-grid">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <span key={d} className="w11-cal-dow">
            {d}
          </span>
        ))}
        {cells.map((c, i) => (
          <span key={i} className={`w11-cal-day ${c.cur ? '' : 'other'} ${c.today ? 'today' : ''}`}>
            {c.d}
          </span>
        ))}
      </div>
    </div>
  );
}

export function NotificationCenter() {
  const items = useNotifications((s) => s.items);
  const dnd = useNotifications((s) => s.dnd);
  return (
    <div className="w11-nc">
      <div className="w11-nc-list w11-panel acrylic">
        <div className="w11-nc-head">
          <span>Notifications</span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className={`w11-icon-btn ${dnd ? 'on' : ''}`} title="Do not disturb" onClick={() => setDnd(!dnd)}>
              <Glyph name={dnd ? 'bellOff' : 'bell'} size={14} />
            </button>
            {items.length > 0 && (
              <button className="w11-btn small" onClick={clearNotifications}>
                Clear all
              </button>
            )}
          </div>
        </div>
        {items.length === 0 && <div className="w11-nc-empty">No new notifications</div>}
        <div className="w11-nc-items">
          {items.map((n) => {
            const app = getApp(n.appId);
            return (
              <div key={n.id} className="w11-nc-item">
                <div className="w11-toast-head">
                  <span className="w11-toast-app">
                    {app ? app.icon(14) : <Glyph name="info" size={14} />} {app?.name ?? 'System'}
                    <small>{new Date(n.time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</small>
                  </span>
                  <button className="w11-icon-btn" onClick={() => dismissNotification(n.id)}>
                    <Glyph name="close" size={10} />
                  </button>
                </div>
                <div className="w11-toast-title">{n.title}</div>
                {n.body && <div className="w11-toast-body">{n.body}</div>}
              </div>
            );
          })}
        </div>
      </div>
      <div className="w11-panel acrylic">
        <Calendar />
      </div>
    </div>
  );
}
