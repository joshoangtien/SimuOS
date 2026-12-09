import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../../../kernel/types';
import { closeWindow, openWindow, setWindowArgs, setWindowTitle } from '../../../kernel/windows';
import { kernelConfig } from '../../../kernel/apps';
import { getSetting, setSetting, useSetting } from '../../../kernel/settings';
import { launchNode } from '../../../kernel/runtime';
import { resolvePath } from '../../../kernel/vfs';
import { complete, execute, splitList, tokenize, type LineClass, type ShellContext } from '../../../kernel/shell/engine';
import { HeaderEnd, HeaderStart } from '../shell/WindowFrame';
import { Sym } from '../icons';
import { flavor, K } from '../flavor';
import { posixPaths } from '../paths';
import { openPopover } from '../ui';
import './apps.css';

interface Line {
  text: string;
  cls?: LineClass | 'prompt';
  prompt?: { user: string; path: string; root?: boolean };
}

const APP_ALIASES: Record<string, string> = {
  nautilus: 'files',
  files: 'files',
  'gnome-text-editor': 'texteditor',
  gedit: 'texteditor',
  nano: 'texteditor',
  vim: 'texteditor',
  vi: 'texteditor',
  'gnome-calculator': 'calculator',
  firefox: 'firefox',
  'gnome-terminal': 'terminal',
  'gnome-control-center': 'settings',
  'gnome-system-monitor': 'sysmonitor',
  loupe: 'imageviewer',
  eog: 'imageviewer',
};

/** Simulated package repository. */
const REPO: Record<string, { version: string; size: string; desc: string }> = {
  git: { version: '1:2.43.0-1ubuntu7', size: '3,679 kB', desc: 'fast, scalable, distributed revision control system' },
  htop: { version: '3.3.0-4build1', size: '171 kB', desc: 'interactive processes viewer' },
  curl: { version: '8.5.0-2ubuntu10', size: '227 kB', desc: 'command line tool for transferring data with URL syntax' },
  cowsay: { version: '3.03+dfsg2-8', size: '18.6 kB', desc: 'configurable talking cow' },
  vim: { version: '2:9.1.0016-1ubuntu7', size: '1,882 kB', desc: 'Vi IMproved - enhanced vi editor' },
  'build-essential': { version: '12.10ubuntu1', size: '4,928 B', desc: 'Informational list of build-essential packages' },
  nodejs: { version: '18.19.1+dfsg-6ubuntu5', size: '12.3 MB', desc: 'evented I/O for V8 javascript - runtime executable' },
  sl: { version: '5.02-1build1', size: '12.6 kB', desc: 'Correct you if you type `sl` by mistake' },
  tree: { version: '2.1.1-2ubuntu3', size: '47.9 kB', desc: 'displays an indented directory tree, in color' },
  neofetch: { version: '7.1.0-4', size: '81.5 kB', desc: 'Shows Linux System Information with Distribution Logo' },
  python3: { version: '3.12.3-0ubuntu2', size: '23.0 kB', desc: 'interactive high-level object-oriented language' },
  nano: { version: '7.2-2build1', size: '282 kB', desc: 'small, friendly text editor inspired by Pico' },
};
const PREINSTALLED = ['python3', 'nano', 'tree', 'neofetch'];
const installed = () => [...PREINSTALLED, ...getSetting<string[]>('gn.installed', [])];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cow(text: string) {
  const t = text || 'Moo!';
  const bar = '_'.repeat(t.length + 2);
  return [` ${bar}`, `< ${t} >`, ` ${'-'.repeat(t.length + 2)}`, '        \\   ^__^', '         \\  (oo)\\_______', '            (__)\\       )\\/\\', '                ||----w |', '                ||     ||'];
}

export default function Terminal({ win, args }: AppProps) {
  const cfg = kernelConfig();
  const f = flavor();
  const paths = posixPaths(cfg.homePath);
  const startCwd = (args.cwd as string) && resolvePath(args.cwd as string) ? (args.cwd as string) : cfg.homePath;
  const [cwd, setCwd] = useState(startCwd);
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>(() => (args.history as string[]) ?? []);
  const [hIdx, setHIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [pwPrompt, setPwPrompt] = useState<null | ((pw: string | null) => void)>(null);
  const [fontSize, setFontSize] = useSetting(K.terminalFontSize, 14);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cwdRef = useRef(cwd);
  const abort = useRef(false);
  const sudoUntil = useRef(0);
  cwdRef.current = cwd;

  const host = getSetting(K.hostname, f.hostname);
  const user = cfg.user.username;

  useEffect(() => {
    setWindowTitle(win.id, `${user}@${host}: ${paths.display(cwd)}`);
    setWindowArgs(win.id, { cwd, history: history.slice(-50) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cwd, win.id, history]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines, busy, pwPrompt]);

  const errCount = useRef(0);
  const print = (text: string, cls?: LineClass) => {
    if (cls === 'err') errCount.current++;
    setLines((l) => [...l, ...text.split('\n').map((t) => ({ text: t, cls }))]);
  };

  const osInfo = () => {
    const mem = ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) * 1024;
    const info = [
      `${user}@${host}`,
      '-'.repeat(user.length + host.length + 1),
      `OS: ${f.prettyName} ${f.version} x86_64`,
      'Host: SimuOS Virtual Machine',
      `Kernel: ${f.kernel}`,
      `Uptime: ${Math.floor(performance.now() / 60000)} mins`,
      `Packages: ${1640 + installed().length} (dpkg), 9 (snap)`,
      'Shell: bash 5.2.21',
      `Resolution: ${screen.width}x${screen.height}`,
      `DE: GNOME ${f.gnome}`,
      'WM: Mutter',
      `Theme: Yaru [GTK3]`,
      'Terminal: gnome-terminal',
      `CPU: ${navigator.hardwareConcurrency ?? 4} x Virtual CPU`,
      `Memory: ${Math.round(mem * 0.31)}MiB / ${mem}MiB`,
    ];
    const logo = ['      .-----.     ', '    .´  ___  `.   ', '   /  .´   `.  \\  ', '  ;  /  (o)  \\  ; ', '  |  |       |  | ', '  ;  \\       /  ; ', '   \\  `.___.´  /  ', '    `.       .´   ', '      `-----´     ', '                  ', '                  ', '                  ', '                  ', '                  ', '                  '];
    return info.map((l, i) => `${logo[i] ?? ' '.repeat(18)}  ${l}`).concat(['']);
  };

  const ctx = (): ShellContext => ({
    dialect: 'bash',
    cwd: cwdRef.current,
    setCwd: (p) => {
      cwdRef.current = p;
      setCwd(p);
    },
    home: cfg.homePath,
    style: paths,
    user,
    hostname: host,
    print,
    clear: () => setLines([]),
    exit: () => void closeWindow(win.id),
    history,
    appAliases: APP_ALIASES,
    launch: (appId, a) => openWindow(appId, a ?? {}),
    launchNode: (id) => launchNode(id),
    osInfo: osInfo(),
    uname: `Linux ${host} ${f.kernel} #49-${f.prettyName} SMP PREEMPT_DYNAMIC x86_64 x86_64 x86_64 GNU/Linux`,
    release: [`Distributor ID:\t${f.prettyName}`, `Description:\t${f.prettyName} ${f.version}`, `Release:\t${f.version.split(' ')[0].split('.').slice(0, 2).join('.')}`, `Codename:\t${f.codename}`],
  });

  const askPassword = () =>
    new Promise<string | null>((resolve) => {
      setPwPrompt(() => resolve);
      requestAnimationFrame(() => inputRef.current?.focus());
    });

  // ---------------- apt ----------------
  async function apt(argv: string[], root: boolean) {
    const [sub, ...rest] = argv;
    const pkgs = rest.filter((a) => !a.startsWith('-'));
    const step = async (text: string, ms = 120, cls?: LineClass) => {
      if (abort.current) throw new Error('^C');
      print(text, cls);
      await sleep(ms);
    };
    if (!sub || sub === '--help' || sub === 'help') {
      print('apt 2.7.14 (amd64)\nUsage: apt [options] command\n\nMost used commands:\n  list - list packages based on package names\n  search - search in package descriptions\n  show - show package details\n  install - install packages\n  remove - remove packages\n  update - update list of available packages\n  upgrade - upgrade the system by installing/upgrading packages');
      return;
    }
    if (sub === 'list') {
      const only = rest.includes('--installed');
      print('Listing... Done');
      for (const [name, p] of Object.entries(REPO)) {
        const inst = installed().includes(name);
        if (only && !inst) continue;
        print(`${name}/${f.codename},now ${p.version} amd64${inst ? ' [installed]' : ''}`, inst ? 'ok' : 'out');
      }
      return;
    }
    if (sub === 'search') {
      const q = pkgs[0]?.toLowerCase() ?? '';
      print('Sorting... Done\nFull Text Search... Done');
      Object.entries(REPO)
        .filter(([n, p]) => n.includes(q) || p.desc.toLowerCase().includes(q))
        .forEach(([n, p]) => print(`${n}/${f.codename} ${p.version} amd64\n  ${p.desc}\n`));
      return;
    }
    if (sub === 'show') {
      const p = REPO[pkgs[0]];
      if (!p) return print(`E: No packages found`, 'err');
      print(`Package: ${pkgs[0]}\nVersion: ${p.version}\nPriority: optional\nSection: universe\nInstalled-Size: ${p.size}\nDescription: ${p.desc}`);
      return;
    }
    if (!root) {
      print(`E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)`, 'err');
      print(`E: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?`, 'err');
      return;
    }
    if (sub === 'update') {
      const mirrors = [`http://archive.ubuntu.com/ubuntu ${f.codename} InRelease`, `http://archive.ubuntu.com/ubuntu ${f.codename}-updates InRelease`, `http://security.ubuntu.com/ubuntu ${f.codename}-security InRelease`, `http://archive.ubuntu.com/ubuntu ${f.codename}-backports InRelease`];
      for (let i = 0; i < mirrors.length; i++) await step(`${i % 3 === 1 ? 'Get' : 'Hit'}:${i + 1} ${mirrors[i]}${i % 3 === 1 ? ' [126 kB]' : ''}`, 260);
      await step('Fetched 126 kB in 1s (148 kB/s)', 200);
      await step('Reading package lists... Done', 300);
      await step('Building dependency tree... Done', 200);
      await step('Reading state information... Done', 150);
      print('All packages are up to date.');
      return;
    }
    if (sub === 'upgrade' || sub === 'full-upgrade') {
      await step('Reading package lists... Done', 300);
      await step('Building dependency tree... Done', 200);
      await step('Reading state information... Done', 150);
      await step('Calculating upgrade... Done', 300);
      print('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.');
      return;
    }
    if (sub === 'install' || sub === 'remove' || sub === 'purge') {
      if (!pkgs.length) return print(sub === 'install' ? 'E: No packages specified for installation' : 'E: No packages specified for removal', 'err');
      await step('Reading package lists... Done', 300);
      await step('Building dependency tree... Done', 200);
      await step('Reading state information... Done', 150);
      const unknown = pkgs.filter((p) => !REPO[p]);
      if (unknown.length) return print(`E: Unable to locate package ${unknown[0]}`, 'err');
      const extra = getSetting<string[]>('gn.installed', []);
      if (sub === 'install') {
        const todo = pkgs.filter((p) => !installed().includes(p));
        pkgs.filter((p) => installed().includes(p)).forEach((p) => print(`${p} is already the newest version (${REPO[p].version}).`));
        if (!todo.length) return print('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.');
        print(`The following NEW packages will be installed:\n  ${todo.join(' ')}`);
        print(`0 upgraded, ${todo.length} newly installed, 0 to remove and 0 not upgraded.`);
        if (!rest.includes('-y')) {
          print('Do you want to continue? [Y/n] Y');
        }
        for (let i = 0; i < todo.length; i++) await step(`Get:${i + 1} http://archive.ubuntu.com/ubuntu ${f.codename}/universe amd64 ${todo[i]} amd64 ${REPO[todo[i]].version} [${REPO[todo[i]].size}]`, 380);
        await step(`Fetched ${todo.length * 0.4 + 0.1} MB in 1s`, 200);
        for (const p of todo) {
          await step(`Selecting previously unselected package ${p}.`, 120);
          await step(`Unpacking ${p} (${REPO[p].version}) ...`, 260);
        }
        for (const p of todo) await step(`Setting up ${p} (${REPO[p].version}) ...`, 220);
        await step('Processing triggers for man-db (2.12.0-4build2) ...', 300);
        setSetting('gn.installed', [...new Set([...extra, ...todo])]);
      } else {
        const todo = pkgs.filter((p) => extra.includes(p));
        if (!todo.length) return print(`Package '${pkgs[0]}' is not installed, so not removed\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.`);
        print(`The following packages will be REMOVED:\n  ${todo.join(' ')}`);
        for (const p of todo) await step(`Removing ${p} (${REPO[p].version}) ...`, 300);
        setSetting('gn.installed', extra.filter((p) => !todo.includes(p)));
      }
      return;
    }
    print(`E: Invalid operation ${sub}`, 'err');
  }

  /** Commands provided by packages or handled outside the shared engine. Returns true if handled. */
  async function special(line: string, root: boolean): Promise<boolean> {
    const tokens = tokenize(line.trim());
    if (tokens.includes('|') || tokens.includes('>') || tokens.includes('>>')) return false;
    const [cmd, ...rest] = tokens;
    const has = (p: string) => installed().includes(p);
    switch (cmd) {
      case 'sudo': {
        if (!rest.length) return print('usage: sudo command', 'err'), true;
        if (Date.now() > sudoUntil.current) {
          const pw = await askPassword();
          if (pw === null) return true;
          if (!pw) {
            print('sudo: 1 incorrect password attempt', 'err');
            return true;
          }
          sudoUntil.current = Date.now() + 5 * 60 * 1000;
        }
        if (!(await special(rest.join(' '), true))) await execute(rest.join(' '), ctx());
        return true;
      }
      case 'apt':
      case 'apt-get':
        await apt(rest, root);
        return true;
      case 'cowsay':
        if (!has('cowsay')) break;
        print(cow(rest.join(' ')).join('\n'));
        return true;
      case 'htop':
      case 'top':
        if (cmd === 'htop' && !has('htop')) break;
        openWindow('sysmonitor');
        return true;
      case 'git':
        if (!has('git')) break;
        if (rest[0] === '--version' || rest[0] === 'version') print('git version 2.43.0');
        else if (rest[0] === 'status') print('fatal: not a git repository (or any of the parent directories): .git', 'err');
        else print('usage: git [--version] <command> [<args>]\n(SimuOS: only `git --version` is simulated)');
        return true;
      case 'python3':
      case 'python':
        if (cmd === 'python') return print("Command 'python' not found, did you mean:\n  command 'python3' from deb python3\n  command 'python' from deb python-is-python3", 'err'), true;
        if (rest[0] === '--version' || rest[0] === '-V') print('Python 3.12.3');
        else print('Python 3.12.3 (main, simulated) [GCC 13.2.0] on linux\nInteractive mode is not available in SimuOS.', 'dim');
        return true;
      case 'node':
        if (!has('nodejs')) break;
        print(rest[0] === '--version' || rest[0] === '-v' ? 'v18.19.1' : 'Interactive mode is not available in SimuOS.');
        return true;
      case 'sl':
        if (!has('sl')) break;
        print('      ====        ________                ___________\n  _D _|  |_______/        \\__I_I_____===__|_________|\n   |(_)---  |   H\\________/ |   |        =|___ ___|\n   /     |  |   H  |  |     |   |         ||_| |_||\n  |      |  |   H  |__--------------------| [___] |\n  | ________|___H__/__|_____/[][]~\\_______|       |\n  |/ |   |-----------I_____I [][] []  D   |=======|__');
        return true;
      case 'curl':
        if (!has('curl')) break;
        print(`curl: (6) Could not resolve host: ${rest.find((r) => !r.startsWith('-')) ?? ''} (SimuOS has no network access from the shell)`, 'err');
        return true;
      case 'reboot':
      case 'shutdown':
      case 'poweroff':
        print(root ? 'Use the system menu (top-right corner) to restart or power off.' : `${cmd}: must be superuser.`, root ? 'dim' : 'err');
        return true;
      case 'ifconfig':
      case 'ip':
        print('2: enp0s3: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP\n    inet 10.0.2.15/24 brd 10.0.2.255 scope global dynamic enp0s3');
        return true;
    }
    // Not installed → Ubuntu's command-not-found hint.
    if (REPO[cmd] && !has(cmd)) {
      print(`Command '${cmd}' not found, but can be installed with:\nsudo apt install ${cmd}`, 'err');
      return true;
    }
    return false;
  }

  const run = async (line: string) => {
    setLines((l) => [...l, { text: line, prompt: { user, path: paths.display(cwdRef.current) } }]);
    setInput('');
    setHIdx(null);
    if (line.trim()) setHistory((h) => [...h.filter((x) => x !== line), line].slice(-200));
    setBusy(true);
    abort.current = false;
    try {
      let ok = true;
      for (const { cmd, op } of splitList(line)) {
        if ((op === '&&' && !ok) || (op === '||' && ok)) continue;
        if (abort.current) break;
        const before = errCount.current;
        ok = (await special(cmd.trim(), false)) ? errCount.current === before : await execute(cmd, ctx());
      }
    } catch (e) {
      const msg = (e as Error).message;
      if (msg !== '^C') print(msg, 'err');
    }
    setBusy(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (pwPrompt) {
      if (e.key === 'Enter') {
        const v = input;
        setInput('');
        print(`[sudo] password for ${user}: `);
        const r = pwPrompt;
        setPwPrompt(null);
        r(v);
      } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setInput('');
        const r = pwPrompt;
        setPwPrompt(null);
        print(`[sudo] password for ${user}: ^C`);
        print('sudo: a password is required', 'err');
        r(null);
      }
      return;
    }
    const k = e.key.toLowerCase();
    if (e.ctrlKey && e.shiftKey && k === 'c') {
      e.preventDefault();
      void navigator.clipboard?.writeText(window.getSelection()?.toString() ?? '');
    } else if (e.ctrlKey && e.shiftKey && k === 'v') {
      e.preventDefault();
      void navigator.clipboard?.readText().then((t) => setInput((i) => i + t.replace(/\n/g, ' ')));
    } else if (e.ctrlKey && (k === '+' || k === '=')) {
      e.preventDefault();
      setFontSize(Math.min(28, fontSize + 1));
    } else if (e.ctrlKey && k === '-') {
      e.preventDefault();
      setFontSize(Math.max(9, fontSize - 1));
    } else if (e.key === 'Enter') void run(input);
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
        setLines((l) => [...l, { text: input, prompt: { user, path: paths.display(cwdRef.current) } }, { text: r.options.join('  '), cls: 'out' }]);
      }
      setInput(r.line);
    } else if (e.ctrlKey && k === 'l') {
      e.preventDefault();
      setLines([]);
    } else if (e.ctrlKey && k === 'd' && !input) {
      e.preventDefault();
      void closeWindow(win.id);
    } else if (e.ctrlKey && k === 'c') {
      e.preventDefault();
      setLines((l) => [...l, { text: input + '^C', prompt: { user, path: paths.display(cwdRef.current) } }]);
      setInput('');
    } else if (e.ctrlKey && k === 'u') {
      e.preventDefault();
      setInput('');
    }
  };

  // Ctrl+C while a command is running.
  useEffect(() => {
    if (!busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'c' && !pwPrompt) {
        abort.current = true;
        print('^C');
      }
    };
    const el = scrollRef.current;
    el?.addEventListener('keydown', onKey);
    return () => el?.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, pwPrompt]);

  const Prompt = ({ p }: { p: { user: string; path: string } }) => (
    <>
      <span className="t-user">
        {p.user}@{host}
      </span>
      :<span className="t-path">{p.path}</span>$&nbsp;
    </>
  );

  return (
    <div
      className="gterm"
      style={{ fontSize }}
      ref={scrollRef}
      tabIndex={-1}
      onMouseUp={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <HeaderStart>
        <button className="gn-hb-btn" title="New Window" onClick={() => openWindow('terminal', { cwd }, {})}>
          <Sym name="plus" />
        </button>
      </HeaderStart>
      <HeaderEnd>
        <button
          className="gn-hb-btn"
          title="Menu"
          onClick={(e) =>
            openPopover(e.currentTarget, [
              { label: 'New Window', shortcut: 'Shift+Ctrl+N', onClick: () => openWindow('terminal', { cwd }, {}) },
              { separator: true },
              { label: 'Copy', shortcut: 'Shift+Ctrl+C', onClick: () => void navigator.clipboard?.writeText(window.getSelection()?.toString() ?? '') },
              { label: 'Paste', shortcut: 'Shift+Ctrl+V', onClick: () => void navigator.clipboard?.readText().then((t) => setInput((i) => i + t)) },
              { separator: true },
              { label: 'Zoom In', shortcut: 'Ctrl++', onClick: () => setFontSize(Math.min(28, fontSize + 1)) },
              { label: 'Normal Size', shortcut: 'Ctrl+0', onClick: () => setFontSize(14) },
              { label: 'Zoom Out', shortcut: 'Ctrl+-', onClick: () => setFontSize(Math.max(9, fontSize - 1)) },
              { separator: true },
              { label: 'Clear', shortcut: 'Ctrl+L', onClick: () => setLines([]) },
              { label: 'Close Window', shortcut: 'Shift+Ctrl+Q', onClick: () => void closeWindow(win.id) },
            ])
          }
        >
          <Sym name="menu" />
        </button>
      </HeaderEnd>
      {lines.map((l, i) => (
        <div key={i} className={`t-line ${l.cls ?? ''}`}>
          {l.prompt && <Prompt p={l.prompt} />}
          {l.text || (l.prompt ? '' : '\u00a0')}
        </div>
      ))}
      <div className="t-input">
        {pwPrompt ? <span>[sudo] password for {user}:&nbsp;</span> : !busy && <Prompt p={{ user, path: paths.display(cwd) }} />}
        <input
          ref={inputRef}
          autoFocus
          type={pwPrompt ? 'password' : 'text'}
          className={pwPrompt ? 'pw' : ''}
          spellCheck={false}
          autoComplete="off"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKey}
          disabled={busy && !pwPrompt}
        />
      </div>
    </div>
  );
}
