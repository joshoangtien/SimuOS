import { createFile, mkdirp } from '../../kernel/vfs';
import type { SeedContext } from '../../kernel/types';
import { home } from './paths';

const svgData = (svg: string) => 'data:image/svg+xml;base64,' + btoa(svg);

const SAMPLE_IMAGES: Record<string, string> = {
  'Mountain lake.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9c58d"/><stop offset=".55" stop-color="#f492a0"/><stop offset="1" stop-color="#6d6aa8"/></linearGradient><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d6aa8"/><stop offset="1" stop-color="#252a4a"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/><circle cx="820" cy="300" r="70" fill="#fff3d6"/><path d="M0 520 L220 300 L360 430 L520 220 L700 470 L860 340 L1200 560 V800 H0Z" fill="#3c3f6b"/><path d="M0 560 L180 430 L330 520 L470 400 L640 560 L820 470 L1200 600 V800 H0Z" fill="#2a2d52"/><rect y="590" width="1200" height="210" fill="url(#w)"/><path d="M760 620h120M720 650h200M780 680h80" stroke="#fff3d6" stroke-width="4" opacity=".5"/></svg>`,
  'Forest path.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9f0e0"/><stop offset="1" stop-color="#7fbf8e"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/><g fill="#2f6b45">${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 90 - 20} 640 L${i * 90 + 40} ${260 + (i % 4) * 40} L${i * 90 + 100} 640Z"/>`).join('')}</g><g fill="#1f4d32">${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 130 - 40} 760 L${i * 130 + 30} ${380 + (i % 3) * 50} L${i * 130 + 100} 760Z"/>`).join('')}</g><path d="M520 800 Q600 640 640 560 Q660 640 760 800Z" fill="#d8c08f"/></svg>`,
  'City night.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1030"/><stop offset="1" stop-color="#3a2a6e"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/>${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 197) % 1200}" cy="${(i * 89) % 380}" r="${(i % 3) + 1}" fill="#fff" opacity=".7"/>`).join('')}<g fill="#141834">${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 76}" y="${380 + ((i * 53) % 220)}" width="70" height="500"/>`).join('')}</g><g fill="#ffd36b" opacity=".85">${Array.from({ length: 90 }, (_, i) => `<rect x="${(i % 16) * 76 + 10 + ((i * 7) % 40)}" y="${640 - ((i * 37) % 200)}" width="8" height="10"/>`).join('')}</g></svg>`,
};

const WELCOME = `Welcome to SimuOS — Windows 11 edition!

This is a fully simulated desktop running in your browser.
Everything you create here is saved to your account automatically.

Things to try:
  • Double-click icons on the desktop, drag them around, right-click for more.
  • Open File Explorer to manage files and folders (Ctrl+C / Ctrl+V / Delete / F2 work).
  • Write something in Notepad and save it — it shows up in File Explorer.
  • Draw in Paint, save to Pictures and set it as your desktop background.
  • Open Terminal and type "help".
  • Personalize colors, theme and wallpaper in Settings.
  • Drag a window to the screen edge to snap it.

Keyboard shortcuts (enable full screen from Quick Settings for the Windows key):
  Win / Ctrl+Esc   Start      Win+E   File Explorer     Win+D   Show desktop
  Win+I            Settings   Win+←/→ Snap window       Alt+F4  Close window
`;

export function seedWin11(ctx: SeedContext) {
  const sys = { system: true };
  mkdirp('/Windows/System32', sys);
  mkdirp('/Program Files', sys);
  mkdirp('/$Recycle.Bin', { system: true, hidden: true });
  const h = home(ctx.username);
  mkdirp(h, sys);
  const desktop = mkdirp(`${h}/Desktop`, { system: true, special: 'desktop' });
  const docs = mkdirp(`${h}/Documents`, { system: true, special: 'documents' });
  mkdirp(`${h}/Downloads`, { system: true, special: 'downloads' });
  const pics = mkdirp(`${h}/Pictures`, { system: true, special: 'pictures' });
  mkdirp(`${h}/Music`, { system: true, special: 'music' });
  mkdirp(`${h}/Videos`, { system: true, special: 'videos' });

  createFile(desktop.id, 'Welcome.txt', WELCOME);
  createFile(
    docs.id,
    'Shopping list.txt',
    'Milk\nEggs\nBread\nCoffee beans\nApples\n',
  );
  const work = mkdirp(`${h}/Documents/Projects`);
  createFile(work.id, 'README.md', '# My project\n\nIdeas and notes go here.\n');
  createFile(work.id, 'app.js', "function hello(name) {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(hello('world'));\n");
  for (const [name, svg] of Object.entries(SAMPLE_IMAGES)) createFile(pics.id, name, svgData(svg));

  const sysDir = mkdirp('/Windows/System32');
  createFile(sysDir.id, 'drivers.ini', '[drivers]\nvideo=simu-gpu\naudio=simu-audio\n');
  createFile(sysDir.id, 'license.rtf', 'SimuOS simulated system files.\n');

  const host = 'DESKTOP-' + Math.random().toString(36).slice(2, 9).toUpperCase();
  return {
    settings: {
      'win.hostname': host,
      'win.theme': 'light',
      'win.accent': '#0067c0',
      'win.wallpaper': { type: 'preset', value: 'bloom-light' },
      'win.transparency': true,
      'win.taskbarAlign': 'center',
      'win.taskbarPins': ['explorer', 'edge', 'notepad', 'terminal', 'settings'],
      'win.startPins': ['edge', 'explorer', 'notepad', 'calculator', 'paint', 'photos', 'terminal', 'settings', 'taskmgr'],
      'win.desktopLayout': {},
      'win.iconSize': 'medium',
      'win.showDesktopIcons': true,
      'win.brightness': 100,
      'win.nightLight': false,
      'win.volume': 60,
      'win.wifi': true,
      'win.bluetooth': true,
      'win.airplane': false,
      'win.batterySaver': false,
      'win.clock24': false,
    },
  };
}
