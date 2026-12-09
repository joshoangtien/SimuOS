import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../../../kernel/types';
import { closeWindow, openWindow, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { kernelConfig } from '../../../kernel/apps';
import { getSetting } from '../../../kernel/settings';
import { launchNode } from '../../../kernel/runtime';
import { resolvePath } from '../../../kernel/vfs';
import { complete, execute, type LineClass, type ShellContext } from '../../../kernel/shell/engine';
import { winPaths } from '../paths';
import './apps.css';

interface Line {
  text: string;
  cls?: LineClass | 'prompt';
}

const APP_ALIASES: Record<string, string> = {
  notepad: 'notepad',
  calc: 'calculator',
  calculator: 'calculator',
  explorer: 'explorer',
  mspaint: 'paint',
  paint: 'paint',
  taskmgr: 'taskmgr',
  'ms-settings:': 'settings',
  control: 'settings',
  msedge: 'edge',
  edge: 'edge',
  photos: 'photos',
  wt: 'terminal',
  powershell: 'terminal',
};

export default function Terminal({ win, args }: AppProps) {
  const cfg = kernelConfig();
  const startCwd = (args.cwd as string) && resolvePath(args.cwd as string) ? (args.cwd as string) : cfg.homePath;
  const [cwd, setCwd] = useState(startCwd);
  const [lines, setLines] = useState<Line[]>([
    { text: 'SimuOS PowerShell 7.4 (simulated)', cls: 'accent' },
    { text: "Type 'help' to list available commands.", cls: 'dim' },
    { text: '' },
  ]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cwdRef = useRef(cwd);
  cwdRef.current = cwd;

  const prompt = `PS ${winPaths.display(cwd)}> `;

  useEffect(() => {
    setWindowTitle(win.id, 'Windows PowerShell');
  }, [win.id]);
  useEffect(() => {
    setWindowArgs(win.id, { cwd });
  }, [cwd, win.id]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines]);

  const ctx = (): ShellContext => ({
    dialect: 'powershell',
    cwd: cwdRef.current,
    setCwd: (p) => {
      cwdRef.current = p;
      setCwd(p);
    },
    home: cfg.homePath,
    style: winPaths,
    user: cfg.user.username,
    hostname: getSetting('win.hostname', 'DESKTOP'),
    print: (text, cls) => setLines((l) => [...l, ...text.split('\n').map((t) => ({ text: t, cls }))]),
    clear: () => setLines([]),
    exit: () => void closeWindow(win.id),
    history,
    appAliases: APP_ALIASES,
    launch: (appId, a) => openWindow(appId, a ?? {}),
    launchNode: (id) => launchNode(id),
    osInfo: [
      '',
      `Host Name:                 ${getSetting('win.hostname', 'DESKTOP')}`,
      'OS Name:                   Windows 11 Pro (SimuOS)',
      'OS Version:                10.0.22631 Build 22631',
      `Registered Owner:          ${cfg.user.displayName}`,
      `System Boot Time:          ${new Date(performance.timeOrigin).toLocaleString('en-US')}`,
      'System Type:               x64-based PC (simulated)',
      `Total Physical Memory:     ${((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) * 1024} MB`,
      `Browser:                   ${navigator.userAgent.split(') ').pop()}`,
      '',
    ],
  });

  const run = async (line: string) => {
    setLines((l) => [...l, { text: prompt + line, cls: 'prompt' }]);
    setInput('');
    setHIdx(null);
    if (line.trim()) setHistory((h) => [...h.filter((x) => x !== line), line].slice(-100));
    setBusy(true);
    try {
      await execute(line, ctx());
    } catch (e) {
      setLines((l) => [...l, { text: String((e as Error).message), cls: 'err' }]);
    }
    setBusy(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') void run(input);
    else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const i = hIdx === null ? history.length - 1 : Math.max(0, hIdx - 1);
      setHIdx(i);
      setInput(history[i]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hIdx === null) return;
      const i = hIdx + 1;
      if (i >= history.length) {
        setHIdx(null);
        setInput('');
      } else {
        setHIdx(i);
        setInput(history[i]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const r = complete(input, ctx());
      if (r.options.length > 1 && r.line === input) {
        setLines((l) => [...l, { text: prompt + input, cls: 'prompt' }, { text: r.options.join('    '), cls: 'dim' }]);
      }
      setInput(r.line);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setLines([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c' && !window.getSelection()?.toString()) {
      e.preventDefault();
      setLines((l) => [...l, { text: prompt + input + '^C', cls: 'prompt' }]);
      setInput('');
    }
  };

  return (
    <div
      className="term"
      onMouseUp={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <div className="term-scroll" ref={scrollRef}>
        {lines.map((l, i) => (
          <div key={i} className={`term-line ${l.cls ?? ''}`}>
            {l.text || ' '}
          </div>
        ))}
        <div className="term-input-line">
          {!busy && <span className="term-prompt">{prompt}</span>}
          <input
            ref={inputRef}
            autoFocus
            spellCheck={false}
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            disabled={busy}
          />
        </div>
      </div>
    </div>
  );
}
