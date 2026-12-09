import type { ComponentType, ReactNode } from 'react';

export type NodeKind = 'dir' | 'file';

export interface FsNode {
  id: string;
  parentId: string | null;
  name: string;
  kind: NodeKind;
  /** Text content, or a data: URL for binary files (images). */
  content?: string | null;
  meta: Record<string, unknown>;
  created: number;
  modified: number;
}

export type SyncOp = { op: 'put'; node: FsNode } | { op: 'del'; id: string };

export interface WindowState {
  id: string;
  appId: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  state: 'normal' | 'minimized' | 'maximized';
  snap: 'left' | 'right' | null;
  /** Bounds before maximize/snap, to restore to. */
  restore?: { x: number; y: number; w: number; h: number };
  z: number;
  args?: AppArgs;
  /** Previous state before minimize, to restore to. */
  prevState?: 'normal' | 'maximized';
}

export interface AppArgs {
  /** Node id of a file/folder to open. */
  nodeId?: string;
  /** Path to open. */
  path?: string;
  [k: string]: unknown;
}

export interface AppProps {
  win: WindowState;
  args: AppArgs;
}

export interface AppManifest {
  id: string;
  name: string;
  /** Renders the app icon at the given pixel size. */
  icon: (size: number) => ReactNode;
  component: ComponentType<AppProps>;
  defaultSize: { w: number; h: number };
  minSize?: { w: number; h: number };
  singleInstance?: boolean;
  /** Lower-case extensions this app can open, e.g. ["txt", "md"]. */
  fileTypes?: string[];
  /** Hidden from launchers (Start/All apps). */
  hidden?: boolean;
  category?: string;
  /** Opened in a frame without chrome (e.g. the app draws its own title bar). */
  customChrome?: boolean;
  /** The app draws tabs in the title bar (the frame leaves its icon and title out). */
  tabbedTitlebar?: boolean;
}

export interface KernelConfig {
  osId: string;
  caseInsensitive: boolean;
  homePath: string;
  trashPath: string;
  folderAppId: string;
  user: { username: string; displayName: string };
}

export interface SeedContext {
  username: string;
  displayName: string;
}

/** An OS module plugs a shell + apps into the kernel. */
export interface OsModule {
  id: string;
  config: (user: { username: string; displayName: string }) => KernelConfig;
  /** Creates the initial filesystem + default settings for a fresh environment. */
  seed: (ctx: SeedContext) => { settings: Record<string, unknown> };
  apps: AppManifest[];
  Shell: ComponentType<ShellProps>;
  /** Shown while the environment is loading. */
  BootScreen?: ComponentType;
}

export interface ShellProps {
  /** Return to the OS picker (shut down). */
  onExit: () => void;
  /** Saved session (open windows) to restore after sign-in. */
  session: { windows?: Array<Partial<WindowState> & { active?: boolean }> };
  /** True when this environment was created just now. */
  firstRun: boolean;
}
