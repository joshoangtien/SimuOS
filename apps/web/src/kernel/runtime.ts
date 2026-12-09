import { api, type EnvInfo, type User } from '../platform/api';
import { registerApps, resolveOpen, setKernelConfig } from './apps';
import { notify } from './notifications';
import { allSettings, loadSettings } from './settings';
import { configureSync, flush, markInitialized, markSettingsDirty } from './sync';
import type { FsNode, OsModule, WindowState } from './types';
import { configureVfs, ensureRoot, getNode, loadNodes, ROOT_ID, updateMeta } from './vfs';
import { closeAllWindows, openWindow, sessionSnapshot } from './windows';

export interface BootResult {
  env: EnvInfo;
  session: { windows?: Array<Partial<WindowState> & { active?: boolean }> };
  firstRun: boolean;
}

export async function bootEnvironment(os: OsModule, envId: string, user: User): Promise<BootResult> {
  const data = await api.get<{
    env: EnvInfo;
    settings: Record<string, unknown>;
    session: BootResult['session'];
    nodes: FsNode[];
  }>(`/envs/${envId}`);

  closeAllWindows();
  const cfg = os.config({ username: user.username, displayName: user.displayName });
  setKernelConfig(cfg);
  configureVfs(cfg);
  registerApps(os.apps);
  configureSync({ envId, settings: allSettings, session: sessionSnapshot });
  loadNodes(data.nodes);
  loadSettings(data.settings ?? {});

  if (!data.env.initialized || !getNode(ROOT_ID)) {
    // A previous seed may have been interrupted: start from a clean slate.
    if (data.nodes.length) await api.del(`/envs/${envId}`);
    loadNodes([]);
    ensureRoot();
    const { settings } = os.seed({ username: user.username, displayName: user.displayName });
    loadSettings(settings);
    markSettingsDirty();
    markInitialized();
    return { env: data.env, session: {}, firstRun: true };
  }
  return { env: data.env, session: data.session ?? {}, firstRun: false };
}

export async function shutdownEnvironment() {
  const pending = flush().catch(() => {});
  configureSync({ envId: null, settings: () => ({}), session: () => ({}) });
  closeAllWindows();
  loadNodes([]);
  loadSettings({});
  await pending;
}

/** Opens a file or folder with its associated app. */
export function launchNode(nodeId: string) {
  const r = resolveOpen(nodeId);
  if (!r) {
    const n = getNode(nodeId);
    notify('system', 'No app to open this file', n ? `There is no app associated with "${n.name}".` : '');
    return null;
  }
  // Remember when files were last opened (File Explorer's Home > Recent uses it).
  if (getNode(nodeId)?.kind === 'file') updateMeta(nodeId, { accessed: Date.now() });
  return openWindow(r[0], r[1]);
}
