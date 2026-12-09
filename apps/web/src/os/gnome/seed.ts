import { createFile, mkdirp } from '../../kernel/vfs';
import type { SeedContext } from '../../kernel/types';
import { flavor, K } from './flavor';
import { home, trashPath } from './paths';

const svgData = (svg: string) => 'data:image/svg+xml;base64,' + btoa(svg);

const PICTURES: Record<string, string> = {
  'Sunset dunes.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1b4f"/><stop offset=".5" stop-color="#c4476a"/><stop offset="1" stop-color="#ffb35c"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/><circle cx="600" cy="470" r="110" fill="#ffe2a8"/><path d="M0 560 Q300 470 600 560 T1200 540 V800 H0Z" fill="#a8452f"/><path d="M0 640 Q350 560 700 650 T1200 620 V800 H0Z" fill="#7a2e22"/><path d="M0 720 Q400 660 800 730 T1200 710 V800 H0Z" fill="#4e1c18"/></svg>`,
  'Pine valley.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe8f5"/><stop offset="1" stop-color="#eef7ee"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/><path d="M0 480 L260 250 L420 380 L640 180 L860 400 L1000 300 L1200 450 V800 H0Z" fill="#8fa9b8"/><g fill="#2f5d46">${Array.from({ length: 18 }, (_, i) => `<path d="M${i * 70 - 10} 700 L${i * 70 + 25} ${470 + (i % 5) * 30} L${i * 70 + 60} 700Z"/>`).join('')}</g><rect y="690" width="1200" height="110" fill="#264a37"/></svg>`,
  'Aurora.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#08111f"/>${Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 173) % 1200}" cy="${(i * 97) % 500}" r="${(i % 3) * 0.7 + 0.8}" fill="#fff" opacity=".75"/>`).join('')}<path d="M0 330 C200 180 420 420 640 260 S1000 200 1200 300 V420 C1000 330 820 420 620 380 S200 420 0 470Z" fill="#3df0a8" opacity=".35"/><path d="M0 380 C260 260 460 470 700 330 S1040 280 1200 360 V430 C980 380 760 460 560 430 S180 470 0 500Z" fill="#7a5cff" opacity=".3"/><path d="M0 640 L300 520 L520 600 L800 480 L1200 620 V800 H0Z" fill="#0d1a2c"/></svg>`,
};

const WELCOME = `Welcome to SimuOS — ${'Ubuntu'} edition!

This is a simulated GNOME desktop running in your browser.
Everything you do is saved to your account automatically.

Things to try
  • Click "Activities" (top-left) or press Super to see all windows.
  • Use the dock on the left; the grid button shows all apps.
  • Open Files to browse your home folder — drag & drop, Ctrl+C / Ctrl+V,
    Delete moves to Trash, F2 renames.
  • Open Terminal (Ctrl+Alt+T) and try:  ls -la, cd Documents, cat notes.md,
    echo hello > hi.txt, neofetch, sudo apt update
  • Save a document in Text Editor — it shows up in Files immediately.
  • Change Style, accent colour and background in Settings → Appearance.
  • Drag a window to the top edge to maximize, or to a side to tile it.

Keyboard
  Super            Activities overview      Super+A   Show apps
  Ctrl+Alt+T       Terminal                 Super+E   Files (home)
  Super+←/→/↑/↓    Tile / maximize          Alt+Tab   Switch windows
  Alt+F4           Close window             Super+L   Lock screen
  Super+V          Notifications/calendar   Super+D   Hide all windows

(Full screen from Quick Settings lets the browser pass the Super key through.)
`;

export function seedGnome(ctx: SeedContext) {
  const f = flavor();
  const sys = { system: true };
  for (const d of ['/bin', '/boot', '/dev', '/etc', '/lib', '/media', '/mnt', '/opt', '/proc', '/root', '/snap', '/srv', '/sys', '/tmp', '/usr/bin', '/usr/lib', '/usr/share', '/var/log']) {
    mkdirp(d, sys);
  }
  createFile(mkdirp('/etc').id, 'os-release', [
    `PRETTY_NAME="${f.prettyName} ${f.version}"`,
    `NAME="${f.prettyName}"`,
    `VERSION_ID="${f.version.split(' ')[0].split('.').slice(0, 2).join('.')}"`,
    `VERSION="${f.version} (${f.codename})"`,
    `VERSION_CODENAME=${f.codename}`,
    `ID=${f.id}`,
    'HOME_URL="https://simuos.local/"',
  ].join('\n') + '\n', { system: true });
  createFile(mkdirp('/etc').id, 'hostname', f.hostname + '\n', { system: true });
  createFile(mkdirp('/etc').id, 'fstab', '# <file system> <mount point> <type> <options> <dump> <pass>\n/dev/sda2  /  ext4  errors=remount-ro  0  1\n', { system: true });
  createFile(mkdirp('/var/log').id, 'syslog', `${new Date().toUTCString()} ${f.hostname} systemd[1]: Started SimuOS session.\n`, { system: true });

  const h = home(ctx.username);
  mkdirp(h, { system: true, special: 'home' });
  const desktop = mkdirp(`${h}/Desktop`, { system: true, special: 'desktop' });
  const docs = mkdirp(`${h}/Documents`, { system: true, special: 'documents' });
  mkdirp(`${h}/Downloads`, { system: true, special: 'downloads' });
  mkdirp(`${h}/Music`, { system: true, special: 'music' });
  const pics = mkdirp(`${h}/Pictures`, { system: true, special: 'pictures' });
  mkdirp(`${h}/Videos`, { system: true, special: 'videos' });
  mkdirp(`${h}/Public`, { system: true, special: 'public' });
  mkdirp(`${h}/Templates`, { system: true, special: 'templates' });
  mkdirp(`${h}/snap`, {});
  mkdirp(trashPath(ctx.username), { system: true });

  createFile(mkdirp(h).id, '.bashrc', '# ~/.bashrc: executed by bash for non-login shells.\nalias ll=\'ls -alF\'\nexport EDITOR=gnome-text-editor\n');
  createFile(mkdirp(h).id, '.profile', '# ~/.profile\nif [ -d "$HOME/bin" ] ; then\n    PATH="$HOME/bin:$PATH"\nfi\n');

  createFile(desktop.id, 'Welcome.txt', WELCOME);
  createFile(docs.id, 'notes.md', '# Notes\n\n- [ ] Try the Activities overview\n- [ ] Change the accent colour\n- [x] Boot Ubuntu in a browser tab\n');
  createFile(docs.id, 'todo.txt', 'buy coffee\nwater the plants\ncall mom\n');
  const proj = mkdirp(`${h}/Documents/hello-world`);
  createFile(proj.id, 'main.py', 'def main():\n    print("Hello from SimuOS!")\n\n\nif __name__ == "__main__":\n    main()\n');
  createFile(proj.id, 'README.md', '# hello-world\n\nA tiny Python project.\n');
  createFile(mkdirp(`${h}/Templates`).id, 'Empty Document', '');
  for (const [name, svg] of Object.entries(PICTURES)) createFile(pics.id, name, svgData(svg));

  return {
    settings: {
      [K.hostname]: f.hostname,
      [K.theme]: 'light',
      [K.accent]: f.defaultAccent,
      [K.wallpaper]: { type: 'preset', value: f.defaultWallpaper },
      [K.dockPins]: ['firefox', 'files', 'texteditor', 'terminal', 'calculator', 'settings'],
      [K.dockAutohide]: false,
      [K.dockSize]: 48,
      [K.dockPosition]: 'left',
      [K.dockTrash]: true,
      [K.desktopIcons]: true,
      [K.desktopIconSize]: 'normal',
      [K.desktopLayout]: {},
      [K.clock24]: true,
      [K.clockWeekday]: false,
      [K.volume]: 55,
      [K.brightness]: 100,
      [K.nightLight]: false,
      [K.wifi]: true,
      [K.bluetooth]: true,
      [K.airplane]: false,
      [K.powerMode]: 'balanced',
      [K.showHidden]: false,
      [K.filesView]: 'grid',
      [K.hotCorner]: true,
      [K.batteryPercent]: false,
      'gn.installed': [],
    },
  };
}
