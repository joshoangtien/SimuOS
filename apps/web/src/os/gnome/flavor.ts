/**
 * A GNOME "flavor" customises the shared GNOME shell for one distribution
 * (Ubuntu today; Debian later reuses the same shell with a different flavor).
 */
export interface Flavor {
  id: string;
  prettyName: string;
  version: string;
  codename: string;
  kernel: string;
  gnome: string;
  /** Persistent Ubuntu-style dock on the left vs. a dash shown only in the overview. */
  dock: 'ubuntu' | 'overview';
  defaultAccent: string;
  defaultWallpaper: string;
  hostname: string;
  logoColor: string;
}

export const UBUNTU: Flavor = {
  id: 'ubuntu',
  prettyName: 'Ubuntu',
  version: '24.04.1 LTS',
  codename: 'noble',
  kernel: '6.8.0-49-generic',
  gnome: '46',
  dock: 'ubuntu',
  defaultAccent: 'orange',
  defaultWallpaper: 'numbat',
  hostname: 'ubuntu',
  logoColor: '#e95420',
};

let current: Flavor = UBUNTU;
export const setFlavor = (f: Flavor) => (current = f);
export const flavor = () => current;

/** Settings keys are namespaced per shell. */
export const K = {
  theme: 'gn.theme',
  accent: 'gn.accent',
  wallpaper: 'gn.wallpaper',
  dockPins: 'gn.dockPins',
  dockAutohide: 'gn.dockAutohide',
  dockSize: 'gn.dockSize',
  dockPosition: 'gn.dockPosition',
  dockTrash: 'gn.dockTrash',
  desktopIcons: 'gn.desktopIcons',
  desktopIconSize: 'gn.desktopIconSize',
  desktopLayout: 'gn.desktopLayout',
  hostname: 'gn.hostname',
  clock24: 'gn.clock24',
  clockWeekday: 'gn.clockWeekday',
  volume: 'gn.volume',
  brightness: 'gn.brightness',
  nightLight: 'gn.nightLight',
  wifi: 'gn.wifi',
  bluetooth: 'gn.bluetooth',
  airplane: 'gn.airplane',
  powerMode: 'gn.powerMode',
  showHidden: 'gn.showHidden',
  filesView: 'gn.filesView',
  hotCorner: 'gn.hotCorner',
  batteryPercent: 'gn.batteryPercent',
  editorLineNumbers: 'gn.editorLineNumbers',
  editorWrap: 'gn.editorWrap',
  editorFontSize: 'gn.editorFontSize',
  terminalFontSize: 'gn.terminalFontSize',
} as const;

export const ACCENTS: { id: string; name: string; color: string }[] = [
  { id: 'orange', name: 'Orange', color: '#e95420' },
  { id: 'bark', name: 'Bark', color: '#787859' },
  { id: 'sage', name: 'Sage', color: '#657b69' },
  { id: 'olive', name: 'Olive', color: '#4b8501' },
  { id: 'viridian', name: 'Viridian', color: '#03875b' },
  { id: 'prussian', name: 'Prussian green', color: '#308280' },
  { id: 'blue', name: 'Blue', color: '#0073e5' },
  { id: 'purple', name: 'Purple', color: '#7764d8' },
  { id: 'magenta', name: 'Magenta', color: '#b34cb3' },
  { id: 'red', name: 'Red', color: '#da3450' },
];

export const accentColor = (id: string) => ACCENTS.find((a) => a.id === id)?.color ?? id;
