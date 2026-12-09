import type { AppManifest, OsModule } from '../../kernel/types';
import { AppIcons } from './icons';
import { setFlavor, type Flavor } from './flavor';
import { home, trashPath } from './paths';
import { seedGnome } from './seed';
import Shell from './Shell';
import { BootScreen } from './shell/LockScreen';
import Files from './apps/Files';
import Terminal from './apps/Terminal';
import TextEditor from './apps/TextEditor';
import Settings from './apps/Settings';
import Calculator from './apps/Calculator';
import ImageViewer from './apps/ImageViewer';
import Firefox from './apps/Firefox';
import SystemMonitor from './apps/SystemMonitor';

const TEXT_TYPES = ['txt', 'md', 'log', 'ini', 'conf', 'cfg', 'json', 'js', 'ts', 'css', 'html', 'csv', 'xml', 'py', 'sh', 'yml', 'yaml', 'c', 'h', 'cpp', 'rs', 'go', 'java', 'toml', ''];

const apps: AppManifest[] = [
  { id: 'files', name: 'Files', icon: AppIcons.files, component: Files, defaultSize: { w: 940, h: 600 }, minSize: { w: 480, h: 320 }, category: 'Accessories' },
  { id: 'firefox', name: 'Firefox', icon: AppIcons.firefox, component: Firefox, defaultSize: { w: 1100, h: 720 }, minSize: { w: 480, h: 320 }, fileTypes: ['htm'], category: 'Internet' },
  { id: 'terminal', name: 'Terminal', icon: AppIcons.terminal, component: Terminal, defaultSize: { w: 760, h: 480 }, minSize: { w: 360, h: 200 }, category: 'Utilities' },
  { id: 'texteditor', name: 'Text Editor', icon: AppIcons.texteditor, component: TextEditor, defaultSize: { w: 820, h: 580 }, minSize: { w: 380, h: 260 }, fileTypes: TEXT_TYPES, category: 'Accessories' },
  { id: 'calculator', name: 'Calculator', icon: AppIcons.calculator, component: Calculator, defaultSize: { w: 360, h: 560 }, minSize: { w: 340, h: 500 }, category: 'Utilities' },
  { id: 'imageviewer', name: 'Image Viewer', icon: AppIcons.imageviewer, component: ImageViewer, defaultSize: { w: 900, h: 640 }, minSize: { w: 400, h: 300 }, fileTypes: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'], category: 'Graphics' },
  { id: 'sysmonitor', name: 'System Monitor', icon: AppIcons.sysmonitor, component: SystemMonitor, defaultSize: { w: 820, h: 560 }, minSize: { w: 560, h: 360 }, singleInstance: true, category: 'System' },
  { id: 'settings', name: 'Settings', icon: AppIcons.settings, component: Settings, defaultSize: { w: 980, h: 680 }, minSize: { w: 640, h: 420 }, singleInstance: true, category: 'System' },
];

/** Builds a complete OS module from a GNOME flavor. */
export function gnomeModule(f: Flavor): OsModule {
  return {
    id: f.id,
    config: (user) => {
      setFlavor(f);
      return {
        osId: f.id,
        caseInsensitive: false,
        homePath: home(user.username),
        trashPath: trashPath(user.username),
        folderAppId: 'files',
        user,
      };
    },
    seed: (ctx) => {
      setFlavor(f);
      return seedGnome(ctx);
    },
    apps,
    Shell,
    BootScreen: () => {
      setFlavor(f);
      return BootScreen();
    },
  };
}
