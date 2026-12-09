import { useEffect, useState } from 'react';
import { api, type EnvInfo, type User } from './api';
import { OS_LIST } from './osRegistry';
import type { OsModule } from '../kernel/types';
import { bootEnvironment, shutdownEnvironment, type BootResult } from '../kernel/runtime';
import { flushOnUnload } from '../kernel/sync';
import { startImmersive } from './immersive';

/** Loads an OS module + its environment, then hands control to the OS shell. */
export default function OsHost({ osId, user, onExit }: { osId: string; user: User; onExit: () => void }) {
  const [mod, setMod] = useState<OsModule | null>(null);
  const [boot, setBoot] = useState<BootResult | null>(null);
  const [error, setError] = useState('');

  // Full screen + browser-shortcut blocking while this OS runs.
  useEffect(() => startImmersive(), []);

  useEffect(() => {
    let cancelled = false;
    let started = false;
    const entry = OS_LIST.find((o) => o.id === osId);
    // Deferred so React StrictMode's mount/unmount/mount doesn't boot twice.
    const timer = setTimeout(async () => {
      started = true;
      try {
        const m = await entry!.load!();
        if (cancelled) return;
        setMod(m);
        const minDelay = new Promise((r) => setTimeout(r, 1400));
        const { env } = await api.post<{ env: EnvInfo }>('/envs', { osId });
        const result = await bootEnvironment(m, env.id, user);
        await minDelay;
        if (!cancelled) setBoot(result);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    }, 0);
    const onUnload = () => flushOnUnload();
    addEventListener('pagehide', onUnload);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      removeEventListener('pagehide', onUnload);
      if (started) void shutdownEnvironment();
    };
  }, [osId, user]);

  if (error)
    return (
      <div className="pf-boot-error">
        <h2>Không thể khởi động môi trường</h2>
        <p>{error}</p>
        <button className="pf-btn pf-btn-primary" onClick={onExit}>
          Quay lại
        </button>
      </div>
    );
  if (!mod || !boot) {
    const Boot = mod?.BootScreen;
    return Boot ? <Boot /> : <div className="pf-splash" />;
  }
  const Shell = mod.Shell;
  return <Shell onExit={onExit} session={boot.session} firstRun={boot.firstRun} />;
}
