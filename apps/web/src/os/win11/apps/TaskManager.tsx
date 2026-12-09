import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../../../kernel/types';
import { getApp } from '../../../kernel/apps';
import { closeWindow, focusWindow, openWindow, useWindows } from '../../../kernel/windows';
import { Glyph } from '../icons';
import './apps.css';

/** Pseudo-metrics derived from real browser signals where available. */
function useMetrics() {
  const [cpu, setCpu] = useState<number[]>(Array(60).fill(0));
  const [mem, setMem] = useState<number[]>(Array(60).fill(0));
  const last = useRef(performance.now());
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let start = performance.now();
    const loop = () => {
      frames++;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const t = setInterval(() => {
      const now = performance.now();
      const elapsed = now - start;
      const fps = (frames * 1000) / elapsed;
      frames = 0;
      start = now;
      // Lower frame rate ⇒ busier main thread.
      const load = Math.min(100, Math.max(2, (1 - fps / 60) * 100 + Math.random() * 8 + useWindows.getState().windows.length * 2));
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
      const m = heap ? (heap.usedJSHeapSize / heap.jsHeapSizeLimit) * 100 * 6 : 30 + useWindows.getState().windows.length * 3;
      setCpu((c) => [...c.slice(1), load]);
      setMem((c) => [...c.slice(1), Math.min(100, m)]);
      last.current = now;
    }, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(t);
    };
  }, []);
  return { cpu, mem };
}

function Graph({ data, color }: { data: number[]; color: string }) {
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${100 - v}`).join(' ');
  return (
    <svg className="tm-graph" viewBox="0 0 100 100" preserveAspectRatio="none">
      <polygon points={`0,100 ${pts} 100,100`} fill={color} opacity=".15" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function TaskManager(_: AppProps) {
  const [tab, setTab] = useState<'proc' | 'perf'>('proc');
  const windows = useWindows((s) => s.windows);
  const [sel, setSel] = useState<string | null>(null);
  const { cpu, mem } = useMetrics();
  const groups = [...new Set(windows.map((w) => w.appId))];

  return (
    <div className="tm">
      <div className="tm-side">
        <button className={tab === 'proc' ? 'on' : ''} onClick={() => setTab('proc')}>
          <Glyph name="apps" /> Processes
        </button>
        <button className={tab === 'perf' ? 'on' : ''} onClick={() => setTab('perf')}>
          <Glyph name="bars" /> Performance
        </button>
      </div>
      <div className="tm-main">
        {tab === 'proc' ? (
          <>
            <div className="tm-head">
              <h2>Processes</h2>
              <button className="w11-btn small" onClick={() => openWindow('terminal')}>
                <Glyph name="plus" size={12} /> Run new task
              </button>
              <button className="w11-btn small" disabled={!sel} onClick={() => sel && void closeWindow(sel, true)}>
                <Glyph name="close" size={10} /> End task
              </button>
            </div>
            <div className="tm-table">
              <div className="tm-row head">
                <span>Name</span>
                <span>Status</span>
                <span>CPU</span>
                <span>Memory</span>
              </div>
              <div className="tm-group">Apps ({windows.length})</div>
              {groups.flatMap((g) =>
                windows
                  .filter((w) => w.appId === g)
                  .map((w, i) => (
                    <div
                      key={w.id}
                      className={`tm-row ${sel === w.id ? 'sel' : ''}`}
                      onClick={() => setSel(w.id)}
                      onDoubleClick={() => focusWindow(w.id)}
                    >
                      <span>
                        {getApp(w.appId)?.icon(16)} {w.title}
                      </span>
                      <span>{w.state === 'minimized' ? 'Suspended' : ''}</span>
                      <span>{((cpu[cpu.length - 1] / Math.max(1, windows.length)) * (1 + (i % 3) * 0.2)).toFixed(1)}%</span>
                      <span>{(18 + ((w.id.charCodeAt(0) * 7) % 60) + (w.appId === 'paint' ? 40 : 0)).toFixed(1)} MB</span>
                    </div>
                  )),
              )}
              <div className="tm-group">Background processes</div>
              {['Desktop Window Manager', 'Sync Service', 'Shell Experience Host'].map((n, i) => (
                <div key={n} className="tm-row">
                  <span>
                    <Glyph name="system" /> {n}
                  </span>
                  <span />
                  <span>{(0.1 + i * 0.2).toFixed(1)}%</span>
                  <span>{(12 + i * 9).toFixed(1)} MB</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="tm-perf">
            <h2>Performance</h2>
            <div className="tm-card">
              <div className="tm-card-head">
                <b>CPU</b>
                <span>{cpu[cpu.length - 1].toFixed(0)}%</span>
              </div>
              <Graph data={cpu} color="#1b8adb" />
            </div>
            <div className="tm-card">
              <div className="tm-card-head">
                <b>Memory</b>
                <span>{mem[mem.length - 1].toFixed(0)}%</span>
              </div>
              <Graph data={mem} color="#9c45c4" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
