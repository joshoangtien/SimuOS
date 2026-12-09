import { useEffect, useRef } from 'react';
import { useSetting } from '../../../kernel/settings';
import { useNotifications } from '../../../kernel/notifications';
import { useWindows } from '../../../kernel/windows';
import { getApp } from '../../../kernel/apps';
import { K } from '../flavor';
import { Sym } from '../icons';
import { togglePanel, toggleOverview, useUi } from '../ui';
import { useClock } from './useClock';

export function clockText(now: Date, h24: boolean, weekday: boolean) {
  const date = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(weekday ? { weekday: 'short' } : {}) });
  const time = now.toLocaleTimeString(h24 ? 'en-GB' : 'en-US', { hour: h24 ? '2-digit' : 'numeric', minute: '2-digit' });
  return `${date.replace(',', '')}  ${time}`;
}

export function volumeIcon(v: number) {
  return v === 0 ? 'volume-mute' : v < 50 ? 'volume-low' : 'volume';
}

export default function TopBar() {
  const now = useClock(1000);
  const [h24] = useSetting(K.clock24, true);
  const [weekday] = useSetting(K.clockWeekday, false);
  const [wifi] = useSetting(K.wifi, true);
  const [airplane] = useSetting(K.airplane, false);
  const [volume] = useSetting(K.volume, 55);
  const [bt] = useSetting(K.bluetooth, true);
  const [pct] = useSetting(K.batteryPercent, false);
  const [hotCorner] = useSetting(K.hotCorner, true);
  const panel = useUi((s) => s.panel);
  const overview = useUi((s) => s.overview);
  const unread = useNotifications((s) => s.items.length > 0);
  const dnd = useNotifications((s) => s.dnd);
  const activeApp = useWindows((s) => s.windows.find((w) => w.id === s.activeId && w.state !== 'minimized')?.appId);
  const hotRef = useRef(0);

  // Hot corner: pushing the pointer into the top-left corner toggles the overview.
  useEffect(() => {
    if (!hotCorner) return;
    const onMove = (e: PointerEvent) => {
      if (e.clientX <= 1 && e.clientY <= 1) {
        if (Date.now() - hotRef.current > 800 && !useUi.getState().dragging) {
          hotRef.current = Date.now();
          toggleOverview('windows');
        }
      }
    };
    addEventListener('pointermove', onMove);
    return () => removeEventListener('pointermove', onMove);
  }, [hotCorner]);

  return (
    <div className={`gn-topbar ${overview !== 'off' ? 'in-overview' : ''}`} onContextMenu={(e) => e.preventDefault()}>
      <div className="gn-tb-left">
        <button className={`gn-tb-btn gn-activities ${overview !== 'off' ? 'on' : ''}`} onClick={() => toggleOverview('windows')} title="Activities">
          <span className="ws-dot active" />
          <span className="ws-dot" />
        </button>
        {activeApp && overview === 'off' && (
          <span className="gn-tb-appname">
            {getApp(activeApp)?.icon(16)}
            {getApp(activeApp)?.name}
          </span>
        )}
      </div>
      <button className={`gn-tb-btn gn-tb-clock ${panel === 'calendar' ? 'on' : ''}`} onClick={() => togglePanel('calendar')}>
        {clockText(now, h24, weekday)}
        {(unread || dnd) && <span className={`gn-tb-dot ${dnd ? 'dnd' : ''}`}>{dnd && <Sym name="bell-off" size={12} />}</span>}
      </button>
      <div className="gn-tb-right">
        <button className={`gn-tb-btn gn-tb-status ${panel === 'quick' ? 'on' : ''}`} onClick={() => togglePanel('quick')}>
          {airplane ? <Sym name="plane" size={15} /> : <Sym name={wifi ? 'wifi' : 'wifi-off'} size={15} />}
          {bt && !airplane && <Sym name="bluetooth" size={15} />}
          <Sym name={volumeIcon(volume)} size={15} />
          <Sym name="battery" size={17} />
          {pct && <span className="gn-tb-pct">87 %</span>}
        </button>
      </div>
    </div>
  );
}
