import type { AppArgs, AppManifest, KernelConfig } from './types';
import { extOf, getNode, isInTrash } from './vfs';

const registry = new Map<string, AppManifest>();
let config: KernelConfig | null = null;

export function registerApps(apps: AppManifest[]) {
  registry.clear();
  for (const a of apps) registry.set(a.id, a);
}

export function setKernelConfig(c: KernelConfig) {
  config = c;
}

export function kernelConfig(): KernelConfig {
  if (!config) throw new Error('Kernel not configured');
  return config;
}

export const getApp = (id: string) => registry.get(id);
export const allApps = () => [...registry.values()];

export function appForFile(name: string): AppManifest | undefined {
  const ext = extOf(name);
  return allApps().find((a) => a.fileTypes?.includes(ext));
}

/** Resolves which app should open a node, returns [appId, args]. */
export function resolveOpen(nodeId: string): [string, AppArgs] | null {
  const n = getNode(nodeId);
  if (!n || isInTrash(nodeId)) return null;
  if (n.kind === 'dir') return [kernelConfig().folderAppId, { nodeId }];
  if (n.meta.shortcut && typeof n.meta.shortcut === 'string') return [n.meta.shortcut, (n.meta.shortcutArgs as AppArgs) ?? {}];
  const app = appForFile(n.name);
  return app ? [app.id, { nodeId }] : null;
}
