import { create } from 'zustand';
import { api } from '../platform/api';
import type { FsNode, SyncOp } from './types';

type Status = 'idle' | 'pending' | 'saving' | 'error';

export const useSyncStatus = create<{ status: Status; error?: string; bytesUsed: number }>(() => ({
  status: 'idle',
  bytesUsed: 0,
}));

let envId: string | null = null;
const queue = new Map<string, SyncOp>();
let settingsProvider: (() => Record<string, unknown>) | null = null;
let sessionProvider: (() => Record<string, unknown>) | null = null;
let settingsDirty = false;
let sessionDirty = false;
let initializedFlag: boolean | undefined;
let timer: ReturnType<typeof setTimeout> | null = null;
let inflight: Promise<void> | null = null;
let retryDelay = 1000;
let failed = false;

export function configureSync(opts: {
  envId: string | null;
  settings: () => Record<string, unknown>;
  session: () => Record<string, unknown>;
}) {
  envId = opts.envId;
  settingsProvider = opts.settings;
  sessionProvider = opts.session;
  queue.clear();
  settingsDirty = sessionDirty = false;
  initializedFlag = undefined;
  failed = false;
  retryDelay = 1000;
  if (timer) (clearTimeout(timer), (timer = null));
  useSyncStatus.setState({ status: 'idle', error: undefined });
}

function schedule(delay = 600) {
  if (!envId) return;
  // While failing, keep backing off instead of retrying on every change.
  if (failed) {
    if (!timer) timer = setTimeout(() => void flush(), retryDelay);
    return;
  }
  useSyncStatus.setState({ status: 'pending' });
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), delay);
}

export function queueNode(node: FsNode) {
  queue.set(node.id, { op: 'put', node });
  schedule();
}
export function queueDelete(id: string) {
  queue.set(id, { op: 'del', id });
  schedule();
}
export function markSettingsDirty() {
  settingsDirty = true;
  schedule();
}
export function markSessionDirty() {
  sessionDirty = true;
  schedule(1500);
}
export function markInitialized() {
  initializedFlag = true;
  schedule(0);
}

function takePayload() {
  const ops = [...queue.values()];
  queue.clear();
  const payload: Record<string, unknown> = { ops };
  if (settingsDirty && settingsProvider) payload.settings = settingsProvider();
  if (sessionDirty && sessionProvider) payload.session = sessionProvider();
  if (initializedFlag !== undefined) payload.initialized = initializedFlag;
  const restore = () => {
    // Put ops back in front of anything queued since (newer ops win).
    for (const op of ops) {
      const key = op.op === 'put' ? op.node.id : op.id;
      if (!queue.has(key)) queue.set(key, op);
    }
    if (payload.settings) settingsDirty = true;
    if (payload.session) sessionDirty = true;
    if (payload.initialized !== undefined && initializedFlag === undefined) initializedFlag = true;
  };
  settingsDirty = sessionDirty = false;
  initializedFlag = undefined;
  return { payload, restore };
}

function hasWork() {
  return queue.size > 0 || settingsDirty || sessionDirty || initializedFlag !== undefined;
}

export async function flush(): Promise<void> {
  if (!envId) return;
  if (timer) (clearTimeout(timer), (timer = null));
  if (inflight) {
    await inflight;
    // After a failure the retry timer owns the next attempt.
    if (hasWork() && !failed) return flush();
    return;
  }
  if (!hasWork()) {
    useSyncStatus.setState({ status: 'idle' });
    return;
  }
  const target = envId;
  const { payload, restore } = takePayload();
  useSyncStatus.setState({ status: 'saving' });
  inflight = (async () => {
    try {
      const res = await api.post<{ bytesUsed: number }>(`/envs/${target}/sync`, payload);
      retryDelay = 1000;
      failed = false;
      useSyncStatus.setState({ status: hasWork() ? 'pending' : 'idle', error: undefined, bytesUsed: res.bytesUsed });
    } catch (e) {
      if (envId === target) restore();
      failed = true;
      useSyncStatus.setState({ status: 'error', error: (e as Error).message });
      retryDelay = Math.min(retryDelay * 2, 30000);
      if (envId === target && !timer) timer = setTimeout(() => void flush(), retryDelay);
    } finally {
      inflight = null;
    }
  })();
  await inflight;
  if (hasWork() && envId === target && !failed) schedule(0);
}

/** Best-effort flush when the page is being closed. */
export function flushOnUnload() {
  if (!envId || !hasWork()) return;
  const { payload } = takePayload();
  const body = JSON.stringify(payload);
  fetch(`/api/envs/${envId}/sync`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    credentials: 'include',
    keepalive: body.length < 60000,
  }).catch(() => {});
}
