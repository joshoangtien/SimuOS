import { useEffect, useMemo, useState } from 'react';
import type { AppProps } from '../../../kernel/types';
import { closeWindow, focusWindow, useWindows } from '../../../kernel/windows';
import { getApp, kernelConfig } from '../../../kernel/apps';
import { useSyncStatus } from '../../../kernel/sync';
import * as fs from '../../../kernel/vfs';
import { HeaderTitle } from '../shell/WindowFrame';
import { Sym } from '../icons';
import { openMenu } from '../ui';
import { fmtSize } from '../fileops';
import './apps.css';

const SYSTEM_PROCS = [
  ['systemd', 'root', 0.0, 11.8],
  ['gnome-shell', 'user', 2.1, 268.4],
  ['Xwayland', 'user', 0.3, 74.2],
  ['pipewire', 'user', 0.2, 12.5],
  ['NetworkManager', 'root', 0.0, 19.3],
  ['snapd', 'root', 0.0, 32.6],
  ['tracker-miner-fs-3', 'user', 0.1, 41.0],
  ['gsd-power', 'user', 0.0, 9.8],
] as const;

type Tab = 'processes' | 'resources' | 'filesystems';

function Graph({ data, color, max = 100 }: { data: number[]; color: string; max?: number }) {
  const w = 600;
  const h = 120;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - (v / max) * h}`).join(' ');
  return (
    <svg className="sm-graph" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      {[0.25, 0.5, 0.75].map((y) => (
        <line key={y} x1="0" x2={w} y1={h * y} y2={h * y} className="grid" />
      ))}
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill={color} opacity=".18" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function SystemMonitor(_p: AppProps) {
  const [tab, setTab] = useState<Tab>('processes');
  const windows = useWindows((s) => s.windows);
  const cores = Math.min(navigator.hardwareConcurrency ?? 4, 8);
  const [cpu, setCpu] = useState<number[][]>(() => Array.from({ length: cores }, () => Array(60).fill(3)));
  const [mem, setMem] = useState<number[]>(() => Array(60).fill(30));
  const [net, setNet] = useState<number[]>(() => Array(60).fill(0));
  const status = useSyncStatus((s) => s.status);
  const bytes = useSyncStatus((s) => s.bytesUsed);
  const totalMem = ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) * 1024;

  // Sample "load": based on real frame timing plus open windows.
  useEffect(() => {
    let last = performance.now();
    let frames = 0;
    let raf = 0;
    const loop = () => {
      frames++;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const t = setInterval(() => {
      const now = performance.now();
      const fps = (frames * 1000) / (now - last);
      frames = 0;
      last = now;
      const load = Math.max(1, Math.min(100, (60 - Math.min(60, fps)) * 1.4 + useWindows.getState().windows.length * 2.5));
      setCpu((c) => c.map((series, i) => [...series.slice(1), Math.max(0.5, Math.min(100, load * (0.6 + ((i * 37) % 10) / 12) + Math.random() * 6))]));
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
      const used = heap ? (heap / 1048576 + 1400) / totalMem : 0.28 + useWindows.getState().windows.length * 0.012;
      setMem((m) => [...m.slice(1), Math.min(100, used * 100)]);
      setNet((n) => [...n.slice(1), useSyncStatus.getState().status === 'saving' ? 40 + Math.random() * 40 : Math.random() * 3]);
    }, 1000);
    return () => {
      clearInterval(t);
      cancelAnimationFrame(raf);
    };
  }, [totalMem]);

  const procs = useMemo(() => {
    const user = kernelConfig().user.username;
    const apps = windows.map((w, i) => ({ id: w.id, name: getApp(w.appId)?.name ?? w.appId, cmd: w.appId, user, cpu: (cpu[i % cores]?.[59] ?? 1) / 6, mem: 40 + ((w.id.charCodeAt(0) * 7) % 90), pid: 2400 + i * 17, win: true }));
    const sys = SYSTEM_PROCS.map(([name, u, c, m], i) => ({ id: name, name, cmd: name, user: u === 'user' ? user : 'root', cpu: c, mem: m, pid: 1 + i * 211, win: false }));
    return [...apps, ...sys];
  }, [windows, cpu, cores]);

  const colors = ['#e01b24', '#ff7800', '#f6d32d', '#33d17a', '#3584e4', '#9141ac', '#c061cb', '#986a44'];
  const root = fs.resolvePath('/');
  const used = bytes || (root ? fs.sizeOf(root) : 0);

  return (
    <div className="sysmon">
      <HeaderTitle>
        <div className="gn-viewswitcher gn-hb-nodrag">
          {(
            [
              ['processes', 'Processes', 'list'],
              ['resources', 'Resources', 'activity'],
              ['filesystems', 'File Systems', 'drive'],
            ] as const
          ).map(([id, label, icon]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              <Sym name={icon} size={14} />
              {label}
            </button>
          ))}
        </div>
      </HeaderTitle>
      {tab === 'processes' && (
        <div className="sm-table">
          <div className="sm-row head">
            <span>Process Name</span>
            <span>User</span>
            <span>% CPU</span>
            <span>ID</span>
            <span>Memory</span>
          </div>
          {procs.map((p) => (
            <div
              key={p.id}
              className="sm-row"
              onDoubleClick={() => p.win && focusWindow(p.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                if (!p.win) return;
                openMenu(e, [
                  { label: 'Switch To', onClick: () => focusWindow(p.id) },
                  { separator: true },
                  { label: 'End', onClick: () => void closeWindow(p.id) },
                  { label: 'Kill', danger: true, onClick: () => void closeWindow(p.id, true) },
                ]);
              }}
            >
              <span className="sm-name">
                {p.win ? getApp(windows.find((w) => w.id === p.id)!.appId)?.icon(18) : <Sym name="cpu" size={16} />}
                {p.name}
              </span>
              <span>{p.user}</span>
              <span>{p.cpu.toFixed(1)}</span>
              <span>{p.pid}</span>
              <span>{p.mem.toFixed(1)} MB</span>
            </div>
          ))}
        </div>
      )}
      {tab === 'resources' && (
        <div className="sm-resources">
          <section>
            <h3>CPU</h3>
            <div className="sm-graph-wrap">
              {cpu.map((s, i) => (
                <div key={i} className="sm-graph-layer">
                  <Graph data={s} color={colors[i % colors.length]} />
                </div>
              ))}
            </div>
            <div className="sm-legend">
              {cpu.map((s, i) => (
                <span key={i}>
                  <i style={{ background: colors[i % colors.length] }} />
                  CPU{i + 1} {s[59].toFixed(1)}%
                </span>
              ))}
            </div>
          </section>
          <section>
            <h3>Memory and Swap</h3>
            <Graph data={mem} color="#9141ac" />
            <div className="sm-legend">
              <span>
                <i style={{ background: '#9141ac' }} />
                Memory {((mem[59] / 100) * totalMem / 1024).toFixed(1)} GiB ({mem[59].toFixed(1)}%) of {(totalMem / 1024).toFixed(1)} GiB
              </span>
              <span>
                <i style={{ background: '#2ec27e' }} />
                Swap 0 bytes (0.0%) of 2.0 GiB
              </span>
            </div>
          </section>
          <section>
            <h3>Network</h3>
            <Graph data={net} color="#3584e4" />
            <div className="sm-legend">
              <span>
                <i style={{ background: '#3584e4' }} />
                Sync {status === 'saving' ? 'sending…' : 'idle'}
              </span>
            </div>
          </section>
        </div>
      )}
      {tab === 'filesystems' && (
        <div className="sm-table">
          <div className="sm-row head fs">
            <span>Device</span>
            <span>Directory</span>
            <span>Type</span>
            <span>Total</span>
            <span>Used</span>
          </div>
          <div className="sm-row fs">
            <span className="sm-name">
              <Sym name="drive" size={16} />
              /dev/sda2
            </span>
            <span>/</span>
            <span>ext4</span>
            <span>64.0 MB</span>
            <span className="sm-usage">
              <span className="st-level">
                <i style={{ width: `${Math.max(1, (used / (64 * 1024 * 1024)) * 100)}%` }} />
              </span>
              {fmtSize(used)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
