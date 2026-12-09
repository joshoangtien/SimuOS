import type { AppManifest, OsModule } from '../../kernel/types';
import { AppIcons } from './icons';
import { home } from './paths';
import { seedWin11 } from './seed';
import Shell from './Shell';
import { BootScreen } from './shell/LockScreen';
import Explorer from './apps/explorer/Explorer';
import Notepad from './apps/Notepad';
import Calculator from './apps/Calculator';
import Paint from './apps/Paint';
import Terminal from './apps/Terminal';
import Settings from './apps/Settings';
import Photos from './apps/Photos';
import TaskManager from './apps/TaskManager';
import Browser from './apps/Browser';

const apps: AppManifest[] = [
  {
    id: 'explorer',
    name: 'File Explorer',
    icon: AppIcons.explorer,
    component: Explorer,
    tabbedTitlebar: true,
    defaultSize: { w: 1040, h: 640 },
    minSize: { w: 480, h: 320 },
    category: 'System',
  },
  {
    id: 'notepad',
    name: 'Notepad',
    icon: AppIcons.notepad,
    component: Notepad,
    defaultSize: { w: 820, h: 560 },
    minSize: { w: 360, h: 240 },
    fileTypes: ['txt', 'md', 'log', 'ini', 'json', 'js', 'ts', 'css', 'html', 'csv', 'xml', 'py', 'rtf', 'bat', 'ps1', 'yml', 'yaml'],
    category: 'Productivity',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    icon: AppIcons.calculator,
    component: Calculator,
    defaultSize: { w: 340, h: 540 },
    minSize: { w: 320, h: 500 },
    category: 'Utilities',
  },
  {
    id: 'paint',
    name: 'Paint',
    icon: AppIcons.paint,
    component: Paint,
    defaultSize: { w: 1100, h: 760 },
    minSize: { w: 560, h: 400 },
    fileTypes: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'],
    category: 'Creativity',
  },
  {
    id: 'photos',
    name: 'Photos',
    icon: AppIcons.photos,
    component: Photos,
    defaultSize: { w: 980, h: 680 },
    minSize: { w: 420, h: 320 },
    fileTypes: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'],
    category: 'Creativity',
  },
  {
    id: 'terminal',
    name: 'Terminal',
    icon: AppIcons.terminal,
    component: Terminal,
    defaultSize: { w: 860, h: 520 },
    minSize: { w: 360, h: 220 },
    category: 'Developer',
  },
  {
    id: 'edge',
    name: 'Edge',
    icon: AppIcons.edge,
    component: Browser,
    defaultSize: { w: 1100, h: 720 },
    minSize: { w: 480, h: 320 },
    fileTypes: ['htm'],
    category: 'Internet',
  },
  {
    id: 'settings',
    name: 'Settings',
    icon: AppIcons.settings,
    component: Settings,
    defaultSize: { w: 1000, h: 680 },
    minSize: { w: 640, h: 420 },
    singleInstance: true,
    category: 'System',
  },
  {
    id: 'taskmgr',
    name: 'Task Manager',
    icon: AppIcons.taskmgr,
    component: TaskManager,
    defaultSize: { w: 820, h: 560 },
    minSize: { w: 560, h: 380 },
    singleInstance: true,
    category: 'System',
  },
];

const win11: OsModule = {
  id: 'win11',
  config: (user) => ({
    osId: 'win11',
    caseInsensitive: true,
    homePath: home(user.username),
    trashPath: '/$Recycle.Bin',
    folderAppId: 'explorer',
    user,
  }),
  seed: seedWin11,
  apps,
  Shell,
  BootScreen,
};

export default win11;
