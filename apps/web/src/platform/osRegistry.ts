import type { OsModule } from '../kernel/types';

export interface OsEntry {
  id: string;
  name: string;
  version: string;
  vendor: string;
  description: string;
  status: 'available' | 'soon';
  accent: string;
  load?: () => Promise<OsModule>;
}

/**
 * Every OS ships as its own lazily-loaded chunk under src/os/<id>.
 * To add one: implement an OsModule, set status 'available' and a `load` import.
 */
export const OS_LIST: OsEntry[] = [
  {
    id: 'win11',
    name: 'Windows 11',
    version: '23H2',
    vendor: 'Microsoft',
    description: 'Taskbar ở giữa, Start Menu, File Explorer, Snap layouts và bộ ứng dụng quen thuộc.',
    status: 'available',
    accent: '#0067c0',
    load: () => import('../os/win11').then((m) => m.default),
  },
  {
    id: 'ubuntu',
    name: 'Ubuntu',
    version: '24.04 LTS',
    vendor: 'Canonical',
    description: 'GNOME 46 với Dock, Activities Overview, Files, Terminal bash và apt.',
    status: 'available',
    accent: '#e95420',
    load: () => import('../os/ubuntu').then((m) => m.default),
  },
  {
    id: 'debian',
    name: 'Debian',
    version: '12 Bookworm',
    vendor: 'Debian Project',
    description: 'GNOME nguyên bản, ổn định và tối giản.',
    status: 'soon',
    accent: '#d70a53',
  },
  {
    id: 'mint',
    name: 'Linux Mint',
    version: '22 Cinnamon',
    vendor: 'Linux Mint',
    description: 'Cinnamon với panel dưới, menu ứng dụng kiểu truyền thống.',
    status: 'soon',
    accent: '#87cf3e',
  },
];
