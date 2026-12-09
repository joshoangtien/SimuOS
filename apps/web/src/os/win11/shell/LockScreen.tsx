import { useEffect, useState } from 'react';
import { kernelConfig } from '../../../kernel/apps';
import { useSetting } from '../../../kernel/settings';
import { Glyph, StartLogo } from '../icons';
import { useClock } from './useClock';

export function BootScreen() {
  return (
    <div className="w11-boot">
      <StartLogo size={96} />
      <div className="w11-spinner">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
    </div>
  );
}

export function StatusScreen({ text }: { text: string }) {
  return (
    <div className="w11-status-screen">
      <div className="w11-spinner small">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
      <span>{text}</span>
    </div>
  );
}

export default function LockScreen({ wallpaper, onUnlock, onPower }: { wallpaper: string; onUnlock: () => void; onPower: () => void }) {
  const now = useClock();
  const [stage, setStage] = useState<'lock' | 'signin' | 'welcome'>('lock');
  const [h24] = useSetting('win.clock24', false);
  const user = kernelConfig().user;

  useEffect(() => {
    if (stage !== 'lock') return;
    const go = (e: KeyboardEvent | PointerEvent) => {
      if (e instanceof KeyboardEvent && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      setStage('signin');
    };
    addEventListener('keydown', go);
    addEventListener('pointerdown', go);
    return () => {
      removeEventListener('keydown', go);
      removeEventListener('pointerdown', go);
    };
  }, [stage]);

  const signIn = () => {
    setStage('welcome');
    setTimeout(onUnlock, 900);
  };

  useEffect(() => {
    if (stage !== 'signin') return;
    const k = (e: KeyboardEvent) => e.key === 'Enter' && signIn();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
    // eslint-disable-next-line
  }, [stage]);

  return (
    <div className={`w11-lock stage-${stage}`}>
      <div className="w11-lock-bg" style={{ background: wallpaper }} />
      <div className="w11-lock-clock">
        <div className="w11-lock-time">
          {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: !h24 }).replace(/\s?[AP]M/, '')}
        </div>
        <div className="w11-lock-date">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      </div>
      <div className="w11-lock-signin">
        <div className="w11-lock-avatar">{user.displayName.slice(0, 1).toUpperCase()}</div>
        <div className="w11-lock-name">{user.displayName}</div>
        {stage === 'welcome' ? (
          <div className="w11-lock-welcome">
            <div className="w11-spinner small">
              {Array.from({ length: 5 }, (_, i) => (
                <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />
              ))}
            </div>
            Welcome
          </div>
        ) : (
          <button className="w11-lock-btn" onClick={signIn} autoFocus>
            Sign in
          </button>
        )}
      </div>
      <div className="w11-lock-tray">
        <Glyph name="wifi" size={18} />
        <Glyph name="accessibility" size={18} />
        <button className="w11-icon-btn" title="Shut down" onClick={onPower}>
          <Glyph name="power" size={18} />
        </button>
      </div>
    </div>
  );
}
