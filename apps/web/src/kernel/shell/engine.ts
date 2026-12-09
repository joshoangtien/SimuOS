/**
 * OS-agnostic command interpreter operating on the VFS.
 * Dialects ("powershell" | "bash") change command names, output formats and path style.
 */
import * as fs from '../vfs';
import type { FsNode } from '../types';
import { useWindows, closeWindow } from '../windows';
import { getApp } from '../apps';

export type Dialect = 'powershell' | 'bash';
export type LineClass = 'out' | 'err' | 'dim' | 'dir' | 'ok' | 'accent';

export interface PathStyle {
  /** POSIX internal path → user-facing path. */
  display(posix: string): string;
  /** User input (absolute or relative) → normalized absolute POSIX path. */
  toPosix(input: string, cwd: string): string;
}

export interface ShellContext {
  dialect: Dialect;
  cwd: string;
  setCwd(p: string): void;
  home: string;
  style: PathStyle;
  user: string;
  hostname: string;
  print(text: string, cls?: LineClass): void;
  clear(): void;
  exit(): void;
  history: string[];
  /** Command name → app id, e.g. { notepad: 'notepad' }. */
  appAliases: Record<string, string>;
  launch(appId: string, args?: Record<string, unknown>): void;
  launchNode(nodeId: string): void;
  osInfo: string[];
  /** Output of `uname -a` (bash dialect). */
  uname?: string;
  /** Lines for `lsb_release -a` (bash dialect). */
  release?: string[];
}

interface Io {
  out(text: string, cls?: LineClass): void;
  err(text: string): void;
  /** Marks the command as failed without printing. */
  fail?(): void;
  stdin?: string[];
}

type Cmd = (args: string[], ctx: ShellContext, io: Io) => void | Promise<void>;

export function normalizePosix(p: string) {
  const out: string[] = [];
  for (const part of p.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

/** Shell-style tokenizer supporting quotes and escapes. */
export function tokenize(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q: '"' | "'" | null = null;
  let has = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === q) q = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      q = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (cur || has) out.push(cur);
      cur = '';
      has = false;
    } else if (ch === '|' || ch === '>') {
      if (cur || has) out.push(cur);
      cur = '';
      has = false;
      if (ch === '>' && line[i + 1] === '>') (out.push('>>'), i++);
      else out.push(ch);
    } else cur += ch;
  }
  if (cur || has) out.push(cur);
  return out;
}

const fmtDate = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()} ${((d.getHours() + 11) % 12) + 1}:${p(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
};

function flags(args: string[]) {
  const f = new Set<string>();
  const rest: string[] = [];
  for (const a of args) {
    if (/^--?[a-zA-Z]/.test(a) && !/^-?\d/.test(a)) f.add(a.replace(/^-+/, '').toLowerCase());
    else rest.push(a);
  }
  return { f, rest };
}

function resolve(ctx: ShellContext, p: string): { node?: FsNode; path: string } {
  const path = ctx.style.toPosix(p, ctx.cwd);
  return { node: fs.resolvePath(path), path };
}

function need(ctx: ShellContext, p: string | undefined, io: Io): FsNode | null {
  if (!p) {
    io.err('Missing path argument.');
    return null;
  }
  const { node, path } = resolve(ctx, p);
  if (!node) {
    io.err(
      ctx.dialect === 'bash'
        ? `${p}: No such file or directory`
        : `Cannot find path '${ctx.style.display(path)}' because it does not exist.`,
    );
    return null;
  }
  return node;
}

function splitParent(ctx: ShellContext, p: string) {
  const path = ctx.style.toPosix(p, ctx.cwd);
  const i = path.lastIndexOf('/');
  return { dir: fs.resolvePath(path.slice(0, i) || '/'), name: path.slice(i + 1), path };
}

const sortNodes = (a: FsNode, b: FsNode) =>
  a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1;

const commands: Record<string, Cmd> = {
  help(_a, ctx, io) {
    const ps = ctx.dialect === 'powershell';
    const rows: [string, string][] = [
      [ps ? 'dir, ls, Get-ChildItem' : 'ls [-la]', 'List directory contents'],
      [ps ? 'cd, Set-Location' : 'cd', 'Change directory'],
      [ps ? 'pwd, Get-Location' : 'pwd', 'Print working directory'],
      [ps ? 'mkdir, md' : 'mkdir [-p]', 'Create a directory'],
      [ps ? 'ni, New-Item' : 'touch', 'Create an empty file'],
      [ps ? 'cat, type, Get-Content' : 'cat', 'Show file contents'],
      ['echo <text> [> file]', 'Print text / write to a file'],
      [ps ? 'cp, copy, Copy-Item' : 'cp [-r]', 'Copy files or folders'],
      [ps ? 'mv, move, Move-Item' : 'mv', 'Move or rename'],
      [ps ? 'ren, Rename-Item' : 'mv', 'Rename an item'],
      [ps ? 'rm, del, Remove-Item' : 'rm [-r]', 'Delete items permanently'],
      ['tree', 'Show folder structure'],
      [ps ? 'findstr, Select-String' : 'grep', 'Search text'],
      ['head, tail, wc, sort', 'Text utilities (work with pipes |)'],
      [ps ? 'start <file|app>' : 'xdg-open <file>', 'Open a file or an app'],
      [ps ? 'tasklist / taskkill' : 'ps / kill', 'List or close running apps'],
      [ps ? 'cls, clear' : 'clear', 'Clear the screen'],
      ['whoami, hostname, date', 'System information'],
      [ps ? 'systeminfo' : 'uname -a, neofetch, lsb_release -a', 'Show OS information'],
      ...(ps ? [] : ([['df -h, free -h, uptime, cal', 'Disk, memory, uptime, calendar'], ['sudo apt update | install', 'Package manager (simulated)']] as [string, string][])),
      ['history, exit', 'Command history / close the shell'],
    ];
    io.out(ps ? 'Available commands:' : 'Available commands:', 'accent');
    for (const [c, d] of rows) io.out(`  ${c.padEnd(26)} ${d}`);
  },

  ls(args, ctx, io) {
    const { f, rest } = flags(args);
    const target = rest[0] ? need(ctx, rest[0], io) : fs.resolvePath(ctx.cwd);
    if (!target) return;
    const items = target.kind === 'dir' ? fs.listDir(target.id).sort(sortNodes) : [target];
    const showHidden = f.has('a') || f.has('la') || f.has('al') || f.has('force');
    const visible = items.filter(
      (n) => showHidden || !(n.meta.hidden || (ctx.dialect === 'bash' && n.name.startsWith('.'))),
    );
    if (ctx.dialect === 'powershell') {
      io.out('');
      io.out(`    Directory: ${ctx.style.display(fs.pathOf(target.kind === 'dir' ? target.id : target.parentId!))}`);
      io.out('');
      io.out('Mode                 LastWriteTime         Length Name', 'accent');
      io.out('----                 -------------         ------ ----', 'accent');
      for (const n of visible) {
        const mode = n.kind === 'dir' ? 'd----' : '-a---';
        const len = n.kind === 'file' ? String(fs.sizeOf(n)) : '';
        io.out(`${mode}        ${fmtDate(n.modified).padStart(22)} ${len.padStart(14)} ${n.name}`, n.kind === 'dir' ? 'dir' : 'out');
      }
      io.out('');
      return;
    }
    const long = f.has('l') || f.has('la') || f.has('al');
    if (long) {
      io.out(`total ${visible.length}`);
      for (const n of visible) {
        const d = new Date(n.modified);
        const date = `${d.toLocaleString('en', { month: 'short' })} ${String(d.getDate()).padStart(2)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        io.out(
          `${n.kind === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--'} 1 ${ctx.user} ${ctx.user} ${String(n.kind === 'file' ? fs.sizeOf(n) : 4096).padStart(7)} ${date} ${n.name}`,
          n.kind === 'dir' ? 'dir' : 'out',
        );
      }
    } else if (visible.length) {
      io.out(visible.map((n) => (n.name.includes(' ') ? `'${n.name}'` : n.name)).join('  '));
    }
  },

  cd(args, ctx, io) {
    const p = args[0] ?? (ctx.dialect === 'bash' ? '~' : '');
    if (!p) return;
    const node = need(ctx, p, io);
    if (!node) return;
    if (node.kind !== 'dir') return io.err(`${p}: Not a directory`);
    ctx.setCwd(fs.pathOf(node.id));
  },

  pwd(_a, ctx, io) {
    if (ctx.dialect === 'powershell') {
      io.out('');
      io.out('Path', 'accent');
      io.out('----', 'accent');
      io.out(ctx.style.display(ctx.cwd));
      io.out('');
    } else io.out(ctx.cwd);
  },

  mkdir(args, ctx, io) {
    const { rest } = flags(args);
    if (!rest.length) return io.err('mkdir: missing operand');
    for (const p of rest) {
      try {
        const posix = ctx.style.toPosix(p, ctx.cwd);
        if (fs.resolvePath(posix)) {
          io.err(ctx.dialect === 'bash' ? `mkdir: cannot create directory '${p}': File exists` : `An item with the specified name ${ctx.style.display(posix)} already exists.`);
          continue;
        }
        fs.mkdirp(posix);
      } catch (e) {
        io.err((e as Error).message);
      }
    }
  },

  touch(args, ctx, io) {
    const { f, rest } = flags(args);
    if (f.has('itemtype') || f.has('type')) {
      // New-Item -ItemType Directory <name>
      const i = rest.findIndex((x) => /^(directory|file)$/i.test(x));
      const kind = i >= 0 ? rest.splice(i, 1)[0].toLowerCase() : 'file';
      if (kind === 'directory') return commands.mkdir(rest, ctx, io);
    }
    for (const p of rest) {
      const { dir, name } = splitParent(ctx, p);
      if (!dir) return io.err(`touch: cannot touch '${p}': No such file or directory`);
      const ex = fs.findChild(dir.id, name);
      try {
        if (ex) fs.writeFile(ex.id, ex.content ?? '');
        else fs.createFile(dir.id, name, '');
      } catch (e) {
        io.err((e as Error).message);
      }
    }
  },

  cat(args, ctx, io) {
    if (!args.length && io.stdin) return io.stdin.forEach((l) => io.out(l));
    for (const p of args) {
      const n = need(ctx, p, io);
      if (!n) continue;
      if (n.kind === 'dir') {
        io.err(ctx.dialect === 'bash' ? `cat: ${p}: Is a directory` : `Access to the path '${p}' is denied.`);
        continue;
      }
      const c = n.content ?? '';
      if (c.startsWith('data:')) io.out(`[binary file: ${n.name}]`, 'dim');
      else c.split('\n').forEach((l) => io.out(l));
    }
  },

  echo(args, _ctx, io) {
    io.out(args.join(' '));
  },

  cp(args, ctx, io) {
    const { rest } = flags(args);
    if (rest.length < 2) return io.err('cp: missing destination file operand');
    const dest = rest.pop()!;
    for (const src of rest) {
      const n = need(ctx, src, io);
      if (!n) continue;
      const d = resolve(ctx, dest);
      try {
        if (d.node?.kind === 'dir') fs.copy(n.id, d.node.id);
        else {
          const { dir, name } = splitParent(ctx, dest);
          if (!dir) return io.err(`cp: cannot create '${dest}': No such directory`);
          if (d.node && n.kind === 'file') fs.writeFile(d.node.id, n.content ?? '');
          else {
            const c = fs.copy(n.id, dir.id);
            fs.rename(c.id, name);
          }
        }
      } catch (e) {
        io.err((e as Error).message);
      }
    }
  },

  mv(args, ctx, io) {
    const { rest } = flags(args);
    if (rest.length < 2) return io.err('mv: missing destination file operand');
    const dest = rest.pop()!;
    for (const src of rest) {
      const n = need(ctx, src, io);
      if (!n) continue;
      const d = resolve(ctx, dest);
      try {
        if (d.node?.kind === 'dir') fs.move(n.id, d.node.id, { rename: false });
        else {
          const { dir, name } = splitParent(ctx, dest);
          if (!dir) return io.err(`mv: cannot move to '${dest}': No such directory`);
          if (d.node) fs.remove(d.node.id);
          if (dir.id !== n.parentId) fs.move(n.id, dir.id, { rename: false });
          fs.rename(n.id, name);
        }
      } catch (e) {
        io.err((e as Error).message);
      }
    }
  },

  ren(args, ctx, io) {
    if (args.length < 2) return io.err('The syntax of the command is incorrect.');
    const n = need(ctx, args[0], io);
    if (!n) return;
    try {
      fs.rename(n.id, args[1]);
    } catch (e) {
      io.err((e as Error).message);
    }
  },

  rm(args, ctx, io) {
    const { f, rest } = flags(args);
    const recursive = f.has('r') || f.has('rf') || f.has('fr') || f.has('recurse') || f.has('s');
    if (!rest.length) return io.err('rm: missing operand');
    for (const p of rest) {
      const n = need(ctx, p, io);
      if (!n) continue;
      if (n.kind === 'dir' && fs.listDir(n.id).length && !recursive) {
        io.err(
          ctx.dialect === 'bash'
            ? `rm: cannot remove '${p}': Is a directory (use -r)`
            : `The item at ${p} has children and the Recurse parameter was not specified.`,
        );
        continue;
      }
      if (fs.isAncestor(n.id, fs.resolvePath(ctx.cwd)?.id ?? '')) {
        io.err(`Cannot remove '${p}' because it is in use.`);
        continue;
      }
      try {
        fs.remove(n.id);
      } catch (e) {
        io.err((e as Error).message);
      }
    }
  },

  tree(args, ctx, io) {
    const root = args[0] ? need(ctx, args[0], io) : fs.resolvePath(ctx.cwd);
    if (!root || root.kind !== 'dir') return;
    io.out(ctx.dialect === 'bash' ? '.' : ctx.style.display(fs.pathOf(root.id)));
    let dirs = 0,
      files = 0;
    const walk = (id: string, prefix: string) => {
      const kids = fs.listDir(id).sort(sortNodes).filter((n) => !n.meta.hidden);
      kids.forEach((k, i) => {
        const last = i === kids.length - 1;
        io.out(`${prefix}${last ? '└── ' : '├── '}${k.name}`, k.kind === 'dir' ? 'dir' : 'out');
        if (k.kind === 'dir') {
          dirs++;
          walk(k.id, prefix + (last ? '    ' : '│   '));
        } else files++;
      });
    };
    walk(root.id, '');
    io.out('');
    io.out(`${dirs} directories, ${files} files`, 'dim');
  },

  grep(args, ctx, io) {
    const { f, rest } = flags(args);
    const pattern = rest.shift();
    if (!pattern) return io.err('Usage: grep <pattern> [file...]');
    const ci = f.has('i');
    let re: RegExp;
    try {
      re = new RegExp(pattern, ci ? 'i' : '');
    } catch {
      re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ci ? 'i' : '');
    }
    const scan = (lines: string[], label?: string) =>
      lines.forEach((l) => re.test(l) && io.out(label ? `${label}:${l}` : l));
    if (!rest.length && io.stdin) return scan(io.stdin);
    for (const p of rest) {
      const n = need(ctx, p, io);
      if (n?.kind === 'file') scan((n.content ?? '').split('\n'), rest.length > 1 ? n.name : undefined);
    }
  },

  head(args, ctx, io) {
    const { rest } = flags(args);
    const nIdx = args.findIndex((a) => a === '-n' || a === '-TotalCount' || a === '-First');
    const count = nIdx >= 0 ? Number(args[nIdx + 1]) || 10 : 10;
    const files = rest.filter((a) => a !== String(count));
    const lines = files.length ? (need(ctx, files[0], io)?.content ?? '').split('\n') : (io.stdin ?? []);
    lines.slice(0, count).forEach((l) => io.out(l));
  },

  tail(args, ctx, io) {
    const { rest } = flags(args);
    const nIdx = args.findIndex((a) => a === '-n' || a === '-Last' || a === '-Tail');
    const count = nIdx >= 0 ? Number(args[nIdx + 1]) || 10 : 10;
    const files = rest.filter((a) => a !== String(count));
    const lines = files.length ? (need(ctx, files[0], io)?.content ?? '').split('\n') : (io.stdin ?? []);
    lines.slice(-count).forEach((l) => io.out(l));
  },

  wc(args, ctx, io) {
    const text = args.length ? (need(ctx, args[0], io)?.content ?? '') : (io.stdin ?? []).join('\n');
    const lines = text ? text.split('\n').length : 0;
    const words = text.split(/\s+/).filter(Boolean).length;
    io.out(`${String(lines).padStart(7)} ${String(words).padStart(7)} ${String(text.length).padStart(7)}${args[0] ? ' ' + args[0] : ''}`);
  },

  sort(args, ctx, io) {
    const { f, rest } = flags(args);
    const lines = rest.length ? (need(ctx, rest[0], io)?.content ?? '').split('\n') : [...(io.stdin ?? [])];
    lines.sort((a, b) => a.localeCompare(b));
    if (f.has('r') || f.has('descending')) lines.reverse();
    lines.forEach((l) => io.out(l));
  },

  clear(_a, ctx) {
    ctx.clear();
  },

  whoami(_a, ctx, io) {
    io.out(ctx.dialect === 'powershell' ? `${ctx.hostname.toLowerCase()}\\${ctx.user}` : ctx.user);
  },

  hostname(_a, ctx, io) {
    io.out(ctx.hostname);
  },

  date(_a, ctx, io) {
    const d = new Date();
    io.out(
      ctx.dialect === 'powershell'
        ? '\n' + d.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'medium' }) + '\n'
        : d.toString(),
    );
  },

  uname(args, ctx, io) {
    const full = ctx.uname ?? `Linux ${ctx.hostname} 6.8.0-simu #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`;
    if (args.includes('-a')) io.out(full);
    else if (args.includes('-r')) io.out(full.split(' ')[2] ?? '');
    else if (args.includes('-n')) io.out(ctx.hostname);
    else if (args.includes('-m')) io.out('x86_64');
    else io.out('Linux');
  },

  lsb_release(args, ctx, io) {
    const lines = ctx.release ?? ['Distributor ID:	SimuOS'];
    if (!args.length || args.some((a) => a.includes('a'))) {
      io.out('No LSB modules are available.', 'dim');
      lines.forEach((l) => io.out(l));
    } else lines.filter((l) => args.some((a) => (a === '-d' && l.startsWith('Description')) || (a === '-c' && l.startsWith('Codename')) || (a === '-r' && l.startsWith('Release')) || (a === '-i' && l.startsWith('Distributor')))).forEach((l) => io.out(l));
  },

  true() {},
  false(_a, _ctx, io) {
    io.fail?.();
  },
  uptime(_a, _ctx, io) {
    const mins = Math.floor(performance.now() / 60000);
    const t = new Date().toLocaleTimeString('en-GB');
    const up = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
    const n = useWindows.getState().windows.length;
    io.out(` ${t} up ${up},  1 user,  load average: ${(0.1 + n * 0.07).toFixed(2)}, ${(0.08 + n * 0.05).toFixed(2)}, 0.05`);
  },

  df(args, _ctx, io) {
    const root = fs.resolvePath('/');
    const used = root ? Math.ceil(fs.sizeOf(root) / 1024) : 0;
    const total = 64 * 1024;
    const h = args.some((a) => a.includes('h'));
    const fmt = (k: number) => (h ? (k >= 1024 ? `${(k / 1024).toFixed(1)}M` : `${k}K`) : String(k));
    io.out(`Filesystem     ${h ? ' Size  Used Avail' : '1K-blocks  Used Available'} Use% Mounted on`, 'accent');
    io.out(`simufs         ${fmt(total).padStart(h ? 5 : 9)} ${fmt(used).padStart(5)} ${fmt(total - used).padStart(h ? 5 : 9)} ${String(Math.max(1, Math.round((used / total) * 100))).padStart(3)}% /`);
    io.out(`tmpfs          ${fmt(8192).padStart(h ? 5 : 9)} ${fmt(0).padStart(5)} ${fmt(8192).padStart(h ? 5 : 9)}   0% /tmp`);
  },

  free(args, _ctx, io) {
    const totalMb = ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) * 1024;
    const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    const used = Math.round(heap ? heap / 1048576 + 1400 : totalMb * 0.3);
    const h = args.some((a) => a.includes('h'));
    const f = (mb: number) => (h ? (mb >= 1024 ? `${(mb / 1024).toFixed(1)}Gi` : `${mb}Mi`) : String(mb * 1024));
    io.out('               total        used        free      shared  buff/cache   available', 'accent');
    io.out(`Mem:    ${f(totalMb).padStart(12)}${f(used).padStart(12)}${f(totalMb - used - 900).padStart(12)}${f(120).padStart(12)}${f(900).padStart(12)}${f(totalMb - used).padStart(12)}`);
    io.out(`Swap:   ${f(2048).padStart(12)}${f(0).padStart(12)}${f(2048).padStart(12)}`);
  },

  which(args, ctx, io) {
    for (const a of args) {
      if (ALIASES[ctx.dialect][a] || ctx.appAliases[a]) io.out(`/usr/bin/${a}`);
      else io.err(`which: no ${a} in (/usr/local/bin:/usr/bin:/bin)`);
    }
  },

  cal(_a, _ctx, io) {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const title = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    io.out(title.padStart(10 + Math.ceil(title.length / 2)));
    io.out('Su Mo Tu We Th Fr Sa', 'accent');
    let line = '   '.repeat(first.getDay());
    for (let d = 1; d <= days; d++) {
      line += String(d).padStart(2) + ' ';
      if ((first.getDay() + d) % 7 === 0 || d === days) {
        io.out(line.trimEnd());
        line = '';
      }
    }
  },

  sysinfo(_a, ctx, io) {
    ctx.osInfo.forEach((l) => io.out(l));
  },

  history(_a, ctx, io) {
    ctx.history.forEach((h, i) => io.out(`${String(i + 1).padStart(5)}  ${h}`));
  },

  start(args, ctx, io) {
    const target = args[0];
    if (!target) return io.err('Usage: start <file | folder | app>');
    const app = ctx.appAliases[target.toLowerCase().replace(/\.exe$/, '')];
    if (app) return ctx.launch(app, args[1] ? openArgs(ctx, args[1]) : {});
    const n = need(ctx, target, io);
    if (n) ctx.launchNode(n.id);
  },

  ps(_a, ctx, io) {
    const wins = useWindows.getState().windows;
    if (ctx.dialect === 'powershell') {
      io.out('');
      io.out('Image Name                     PID Window Title', 'accent');
      io.out('========================= ======== ==================================', 'accent');
      wins.forEach((w, i) => io.out(`${(w.appId + '.exe').padEnd(25)} ${String(1000 + i * 4).padStart(8)} ${w.title}`));
    } else {
      io.out('    PID TTY          TIME CMD', 'accent');
      wins.forEach((w, i) => io.out(`${String(1000 + i * 4).padStart(7)} pts/0    00:00:00 ${w.appId}`));
    }
  },

  async kill(args, _ctx, io) {
    const wins = useWindows.getState().windows;
    const target = args.filter((a) => !a.startsWith('/') && !a.startsWith('-')).pop();
    if (!target) return io.err('Usage: kill <pid | name>');
    const pid = Number(target);
    const victims = Number.isFinite(pid)
      ? wins.filter((_w, i) => 1000 + i * 4 === pid)
      : wins.filter((w) => w.appId === target.toLowerCase().replace(/\.exe$/, ''));
    if (!victims.length) return io.err(`No process found matching "${target}".`);
    for (const v of victims) await closeWindow(v.id, true);
    io.out(`SUCCESS: Terminated ${victims.length} process(es).`, 'ok');
  },

  neofetch(_a, ctx, io) {
    ctx.osInfo.forEach((l) => io.out(l, 'accent'));
  },

  exit(_a, ctx) {
    ctx.exit();
  },
};

function openArgs(ctx: ShellContext, p: string) {
  const { node, path } = resolve(ctx, p);
  if (node) return { nodeId: node.id };
  return { path };
}

const ALIASES: Record<Dialect, Record<string, string>> = {
  powershell: {
    dir: 'ls',
    gci: 'ls',
    'get-childitem': 'ls',
    ls: 'ls',
    cd: 'cd',
    chdir: 'cd',
    sl: 'cd',
    'set-location': 'cd',
    pwd: 'pwd',
    gl: 'pwd',
    'get-location': 'pwd',
    mkdir: 'mkdir',
    md: 'mkdir',
    ni: 'touch',
    'new-item': 'touch',
    cat: 'cat',
    type: 'cat',
    gc: 'cat',
    'get-content': 'cat',
    echo: 'echo',
    write: 'echo',
    'write-output': 'echo',
    'write-host': 'echo',
    cp: 'cp',
    copy: 'cp',
    cpi: 'cp',
    'copy-item': 'cp',
    mv: 'mv',
    move: 'mv',
    mi: 'mv',
    'move-item': 'mv',
    ren: 'ren',
    rni: 'ren',
    'rename-item': 'ren',
    rm: 'rm',
    del: 'rm',
    erase: 'rm',
    rd: 'rm',
    rmdir: 'rm',
    ri: 'rm',
    'remove-item': 'rm',
    tree: 'tree',
    findstr: 'grep',
    sls: 'grep',
    'select-string': 'grep',
    'select-object': 'head',
    head: 'head',
    tail: 'tail',
    wc: 'wc',
    'measure-object': 'wc',
    sort: 'sort',
    'sort-object': 'sort',
    cls: 'clear',
    clear: 'clear',
    'clear-host': 'clear',
    whoami: 'whoami',
    hostname: 'hostname',
    date: 'date',
    'get-date': 'date',
    systeminfo: 'sysinfo',
    ver: 'sysinfo',
    history: 'history',
    h: 'history',
    'get-history': 'history',
    start: 'start',
    'start-process': 'start',
    ii: 'start',
    'invoke-item': 'start',
    tasklist: 'ps',
    'get-process': 'ps',
    ps: 'ps',
    taskkill: 'kill',
    'stop-process': 'kill',
    kill: 'kill',
    help: 'help',
    'get-help': 'help',
    exit: 'exit',
  },
  bash: {
    ls: 'ls',
    ll: 'ls',
    dir: 'ls',
    cd: 'cd',
    pwd: 'pwd',
    mkdir: 'mkdir',
    touch: 'touch',
    cat: 'cat',
    echo: 'echo',
    cp: 'cp',
    mv: 'mv',
    rm: 'rm',
    rmdir: 'rm',
    tree: 'tree',
    grep: 'grep',
    head: 'head',
    tail: 'tail',
    wc: 'wc',
    sort: 'sort',
    clear: 'clear',
    whoami: 'whoami',
    hostname: 'hostname',
    date: 'date',
    uname: 'uname',
    neofetch: 'neofetch',
    lsb_release: 'lsb_release',
    uptime: 'uptime',
    true: 'true',
    false: 'false',
    df: 'df',
    free: 'free',
    which: 'which',
    cal: 'cal',
    history: 'history',
    'xdg-open': 'start',
    open: 'start',
    ps: 'ps',
    kill: 'kill',
    pkill: 'kill',
    help: 'help',
    exit: 'exit',
  },
};

/** Names for tab completion. */
export function commandNames(dialect: Dialect) {
  return Object.keys(ALIASES[dialect]);
}

/** Splits a command line on top-level `;`, `&&` and `||` (quotes respected). */
export function splitList(line: string): { cmd: string; op: ';' | '&&' | '||' }[] {
  const out: { cmd: string; op: ';' | '&&' | '||' }[] = [];
  let cur = '';
  let q: string | null = null;
  let op: ';' | '&&' | '||' = ';';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === q) q = null;
      cur += ch;
    } else if (ch === '"' || ch === "'") {
      q = ch;
      cur += ch;
    } else if (ch === ';' || (ch === '&' && line[i + 1] === '&') || (ch === '|' && line[i + 1] === '|')) {
      out.push({ cmd: cur, op });
      op = ch === ';' ? ';' : ch === '&' ? '&&' : '||';
      if (ch !== ';') i++;
      cur = '';
    } else cur += ch;
  }
  out.push({ cmd: cur, op });
  return out.filter((c) => c.cmd.trim());
}

/** Runs a command line: lists joined by `;`, `&&`, `||`, each a pipeline with optional redirection. Returns success. */
export async function execute(line: string, ctx: ShellContext): Promise<boolean> {
  let ok = true;
  // Track `cd` within the line so later commands run in the new directory.
  let cwd = ctx.cwd;
  const live: ShellContext = {
    ...ctx,
    setCwd: (p) => {
      cwd = p;
      ctx.setCwd(p);
    },
  };
  for (const { cmd, op } of splitList(line)) {
    if ((op === '&&' && !ok) || (op === '||' && ok)) continue;
    ok = await executePipeline(cmd, { ...live, cwd });
  }
  return ok;
}

async function executePipeline(line: string, outer: ShellContext): Promise<boolean> {
  const trimmed = line.trim();
  if (!trimmed) return true;
  let failed = false;
  const ctx: ShellContext = {
    ...outer,
    print: (text, cls) => {
      if (cls === 'err') failed = true;
      outer.print(text, cls);
    },
  };
  let tokens = tokenize(trimmed);
  // expand ~ for bash, $HOME / $env:USERPROFILE
  tokens = tokens.map((t) =>
    t === '~' || t.startsWith('~/')
      ? ctx.home + t.slice(1)
      : t.replace(/\$HOME|\$env:USERPROFILE|\$home/gi, ctx.home),
  );

  // Split into pipeline stages and an optional redirection.
  let redirect: { file: string; append: boolean } | null = null;
  const rIdx = tokens.findIndex((t) => t === '>' || t === '>>');
  if (rIdx >= 0) {
    const file = tokens[rIdx + 1];
    if (!file) return (ctx.print('Missing file name for redirection.', 'err'), false);
    redirect = { file, append: tokens[rIdx] === '>>' };
    tokens = tokens.slice(0, rIdx);
  }
  const stages: string[][] = [[]];
  for (const t of tokens) {
    if (t === '|') stages.push([]);
    else stages[stages.length - 1].push(t);
  }

  let stdin: string[] | undefined;
  for (let s = 0; s < stages.length; s++) {
    const [rawName, ...args] = stages[s];
    if (!rawName) return (ctx.print('An empty pipe element is not allowed.', 'err'), false);
    const name = rawName.toLowerCase();
    const last = s === stages.length - 1;
    const captured: string[] = [];
    const io: Io = {
      out: (text, cls) => (last && !redirect ? ctx.print(text, cls) : captured.push(...text.split('\n'))),
      err: (text) => ctx.print(text, 'err'),
      fail: () => {
        failed = true;
      },
      stdin,
    };
    const appId = ctx.appAliases[name.replace(/\.exe$/, '')];
    const key = ALIASES[ctx.dialect][name];
    if (key) await commands[key](args, ctx, io);
    else if (appId && getApp(appId)) ctx.launch(appId, args[0] ? openArgs(ctx, args[0]) : {});
    else {
      ctx.print(
        ctx.dialect === 'bash'
          ? `${rawName}: command not found`
          : `${rawName} : The term '${rawName}' is not recognized as a name of a cmdlet, function, script file, or executable program.`,
        'err',
      );
      return false;
    }
    stdin = captured;
  }

  if (redirect && stdin) {
    try {
      const path = ctx.style.toPosix(redirect.file, ctx.cwd);
      const existing = fs.resolvePath(path);
      const text = stdin.join('\n');
      if (existing && redirect.append) fs.writeFile(existing.id, (existing.content ? existing.content + '\n' : '') + text);
      else fs.writePath(path, text);
    } catch (e) {
      ctx.print((e as Error).message, 'err');
    }
  }
  return !failed;
}

/** Completes the last token against commands or paths. Returns the new line or null. */
export function complete(line: string, ctx: ShellContext): { line: string; options: string[] } {
  const m = /(^|\s)([^\s]*)$/.exec(line);
  const word = m?.[2] ?? '';
  const before = line.slice(0, line.length - word.length);
  if (!before.trim()) {
    const opts = commandNames(ctx.dialect).filter((c) => c.startsWith(word.toLowerCase()));
    return { line: opts.length === 1 ? before + opts[0] + ' ' : line, options: opts };
  }
  const sep = ctx.dialect === 'powershell' ? /[\\/]/ : /\//;
  const parts = word.split(sep);
  const partial = parts.pop() ?? '';
  const dirPart = word.slice(0, word.length - partial.length);
  const dir = fs.resolvePath(ctx.style.toPosix(dirPart || '.', ctx.cwd));
  if (!dir || dir.kind !== 'dir') return { line, options: [] };
  const opts = fs
    .listDir(dir.id)
    .filter((n) => n.name.toLowerCase().startsWith(partial.toLowerCase()))
    .map((n) => n.name + (n.kind === 'dir' ? (ctx.dialect === 'powershell' ? '\\' : '/') : ''));
  if (opts.length === 1) {
    const full = dirPart + opts[0];
    const quoted = full.includes(' ') ? `"${full}"` : full;
    return { line: before + quoted, options: opts };
  }
  return { line, options: opts };
}
