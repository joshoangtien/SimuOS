import type { PathStyle } from '../../kernel/shell/engine';
import { normalizePosix } from '../../kernel/shell/engine';

export const winPaths: PathStyle = {
  display(posix) {
    return 'C:' + (posix === '/' ? '\\' : posix.replace(/\//g, '\\'));
  },
  toPosix(input, cwd) {
    let p = input.trim().replace(/\\/g, '/');
    if (/^[a-z]:/i.test(p)) p = p.slice(2) || '/';
    if (!p.startsWith('/')) p = (cwd === '/' ? '' : cwd) + '/' + p;
    return normalizePosix(p);
  },
};

export const home = (username: string) => `/Users/${username}`;
