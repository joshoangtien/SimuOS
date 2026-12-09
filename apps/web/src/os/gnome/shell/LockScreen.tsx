import { useEffect, useRef, useState } from 'react';
import { kernelConfig } from '../../../kernel/apps';
import { useSetting } from '../../../kernel/settings';
import { flavor, K } from '../flavor';
import { Emblem, Sym } from '../icons';
import { useClock } from './useClock';

export function Avatar({ name, size = 96 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="gn-avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials || <Sym name="user" size={size * 0.5} />}
    </span>
  );
}

export default function LockScreen({ wallpaper, onUnlock }: { wallpaper: string; onUnlock: () => void }) {
  const now = useClock(1000);
  const [h24] = useSetting(K.clock24, true);
  const [stage, setStage] = useState<'clock' | 'auth'>('clock');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const user = kernelConfig().user;

  useEffect(() => {
    if (stage !== 'clock') {
      requestAnimationFrame(() => input.current?.focus());
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      setStage('auth');
      if (e.key.length === 1) setPw(e.key);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [stage]);

  // Return to the clock after inactivity.
  useEffect(() => {
    if (stage !== 'auth' || pw) return;
    const t = setTimeout(() => setStage('clock'), 30000);
    return () => clearTimeout(t);
  }, [stage, pw]);

  const unlock = () => {
    setBusy(true);
    setTimeout(onUnlock, 450);
  };

  return (
    <div className={`gn-lock stage-${stage}`} onClick={() => stage === 'clock' && setStage('auth')}>
      <div className="gn-lock-bg" style={{ background: wallpaper }} />
      <div className="gn-lock-clock">
        <div className="gn-lock-time">{now.toLocaleTimeString(h24 ? 'en-GB' : 'en-US', { hour: h24 ? '2-digit' : 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/, '')}</div>
        <div className="gn-lock-date">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <div className="gn-lock-hint">Click or press a key to unlock</div>
      </div>
      <div className="gn-lock-auth" onClick={(e) => e.stopPropagation()}>
        <Avatar name={user.displayName} size={96} />
        <div className="gn-lock-name">{user.displayName}</div>
        <form
          className="gn-lock-form"
          onSubmit={(e) => {
            e.preventDefault();
            unlock();
          }}
        >
          <input ref={input} type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} disabled={busy} autoComplete="off" />
          <button type="submit" className="gn-lock-go" disabled={busy}>
            {busy ? <span className="gn-spinner small" /> : <Sym name="forward" size={14} weight={2} />}
          </button>
        </form>
        <div className="gn-lock-note">You are signed in to SimuOS — press Enter to continue.</div>
      </div>
      <div className="gn-lock-status">
        <Sym name="wifi" size={15} />
        <Sym name="volume" size={15} />
        <Sym name="battery" size={17} />
      </div>
    </div>
  );
}

/** Plymouth-style boot splash. */
export function BootScreen() {
  const f = flavor();
  return (
    <div className="gn-boot">
      <Emblem size={84} color="#fff" />
      <div className="gn-boot-name">{f.prettyName}</div>
      <div className="gn-boot-dots">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </div>
      <div className="gn-boot-foot">SimuOS</div>
    </div>
  );
}

export function StatusScreen({ text }: { text: string }) {
  return (
    <div className="gn-boot">
      <Emblem size={84} color="#fff" />
      <div className="gn-boot-dots">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </div>
      <div className="gn-boot-foot">{text}</div>
    </div>
  );
}
