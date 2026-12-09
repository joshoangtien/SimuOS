import type { PathStyle } from '../../kernel/shell/engine';
import { normalizePosix } from '../../kernel/shell/engine';

export const home = (username: string) => `/home/${username}`;
export const trashPath = (username: string) => `${home(username)}/.local/share/Trash`;

/** Bash-style paths; the home directory is shown as "~". */
export function posixPaths(homeDir: string): PathStyle {
  return {
    display(posix) {
      if (posix === homeDir) return '~';
      if (posix.startsWith(homeDir + '/')) return '~' + posix.slice(homeDir.length);
      return posix;
    },
    toPosix(input, cwd) {
      let p = input.trim();
      if (p === '~' || p.startsWith('~/')) p = homeDir + p.slice(1);
      if (!p.startsWith('/')) p = (cwd === '/' ? '' : cwd) + '/' + p;
      return normalizePosix(p);
    },
  };
}
