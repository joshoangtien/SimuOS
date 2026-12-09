/**
 * Immersive mode: while an OS is running the page goes full screen and
 * browser shortcuts (Ctrl+W/T/N/R, F5, F11, Alt+←, …) are kept away from
 * the browser so they reach the simulated OS instead.
 *
 * - Fullscreen needs a user gesture: enter() is called from the OS picker
 *   click, and again on the first click/key press if fullscreen was lost
 *   (page reload, Esc in browsers without Keyboard Lock).
 * - Keyboard Lock (Chromium: Chrome, Edge, Opera; secure context only)
 *   captures Esc, Alt+Tab, the Windows/Super key, Ctrl+W, … while full
 *   screen. Holding Esc for ~2 s still exits full screen: browsers always
 *   keep that escape hatch.
 * - Elsewhere, keydown.preventDefault() blocks what the page may block
 *   (F5, Ctrl+R/S/P/F/D/…), and a beforeunload prompt guards closing.
 */

const STORAGE_KEY = 'simuos.immersive';

interface KeyboardLock {
  lock?: (codes?: string[]) => Promise<void>;
  unlock?: () => void;
}
const keyboard = () => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;

export const immersiveSupport = {
  fullscreen: typeof document !== 'undefined' && !!document.fullscreenEnabled,
  keyboardLock: typeof keyboard()?.lock === 'function',
};

export function immersiveEnabled() {
  return localStorage.getItem(STORAGE_KEY) !== 'off';
}
export function setImmersiveEnabled(on: boolean) {
  localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
}

export const isFullscreen = () => !!document.fullscreenElement;

/** Enters full screen and locks the keyboard. Must run inside (or shortly after) a user gesture. */
export async function enterImmersive() {
  if (!immersiveEnabled() || !immersiveSupport.fullscreen) return;
  try {
    if (!isFullscreen()) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    return; // no user activation, or blocked by the embedding page
  }
  try {
    await keyboard()?.lock?.();
  } catch {
    /* not supported / not allowed */
  }
}

export async function exitImmersive() {
  keyboard()?.unlock?.();
  if (isFullscreen()) await document.exitFullscreen().catch(() => {});
}

// Keys whose browser action is blocked. Copy/paste/select-all/undo/redo stay native for text fields.
const CTRL_ALLOWED = new Set(['c', 'v', 'x', 'a', 'z', 'y']);
const CTRL_BLOCKED_NAMED = new Set(['Tab', 'PageUp', 'PageDown', 'F4', 'F5']);
const F_KEYS_BLOCKED = new Set(['F1', 'F3', 'F5', 'F6', 'F7', 'F10', 'F11', 'F12']);

function shouldBlock(e: KeyboardEvent) {
  const k = e.key;
  if (F_KEYS_BLOCKED.has(k)) return true;
  if (e.ctrlKey || e.metaKey) {
    // Ctrl+<letter/digit> opens tabs, closes, prints, saves pages, zooms… — all blocked except text editing keys.
    if (k.length === 1) return !CTRL_ALLOWED.has(k.toLowerCase());
    return CTRL_BLOCKED_NAMED.has(k);
  }
  if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home')) return true;
  return false;
}

/**
 * Activates immersive behaviour for the lifetime of a running OS.
 * Returns a cleanup that releases everything.
 */
let pendingExit: ReturnType<typeof setTimeout> | undefined;

export function startImmersive(): () => void {
  if (!immersiveEnabled()) return () => {};
  // A remount right after unmount (React StrictMode in dev) must not drop full screen.
  clearTimeout(pendingExit);

  // Block browser defaults in the capture phase; the event still propagates, so OS shortcuts keep working.
  const onKey = (e: KeyboardEvent) => {
    if (shouldBlock(e)) e.preventDefault();
  };
  // Regain full screen on the next interaction if it was lost.
  const regain = () => {
    if (!isFullscreen()) void enterImmersive();
  };
  // Guard against closing/reloading the tab by accident (not in dev, where Vite reloads the page).
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    e.returnValue = '';
  };

  addEventListener('keydown', onKey, true);
  addEventListener('pointerdown', regain, true);
  addEventListener('keydown', regain, true);
  if (!import.meta.env.DEV) addEventListener('beforeunload', onBeforeUnload);
  void enterImmersive();

  return () => {
    removeEventListener('keydown', onKey, true);
    removeEventListener('pointerdown', regain, true);
    removeEventListener('keydown', regain, true);
    removeEventListener('beforeunload', onBeforeUnload);
    pendingExit = setTimeout(() => void exitImmersive(), 0);
  };
}
