import { create } from 'zustand';
import type { ReactNode } from 'react';

export interface MenuItem {
  label?: string;
  icon?: ReactNode;
  shortcut?: string;
  onClick?: () => void;
  disabled?: boolean;
  checked?: boolean;
  radio?: boolean;
  submenu?: MenuItem[];
  separator?: boolean;
  danger?: boolean;
}

interface Menu {
  x: number;
  y: number;
  items: MenuItem[];
  /** Popover anchored below an element (headerbar menus) instead of at the cursor. */
  popover?: boolean;
}

export type Panel = 'quick' | 'calendar' | null;
export type Overview = 'off' | 'windows' | 'apps';

export interface DialogSpec {
  title: string;
  message: ReactNode;
  buttons: { id: string; label: string; style?: 'suggested' | 'destructive' }[];
  /** Optional text entry. */
  input?: { value: string; placeholder?: string; select?: [number, number] };
  resolve: (id: string, value?: string) => void;
}

export interface FileChooserSpec {
  mode: 'open' | 'save';
  title?: string;
  defaultName?: string;
  filters?: { label: string; exts: string[] }[];
  startDir?: string;
  resolve: (r: { dirId: string; name: string; nodeId?: string } | null) => void;
}

interface UiState {
  menu: Menu | null;
  panel: Panel;
  overview: Overview;
  dialogs: DialogSpec[];
  fileChooser: FileChooserSpec | null;
  switcher: { index: number } | null;
  renamingDesktop: string | null;
  /** True while dragging a file, so the dock can reveal itself. */
  dragging: boolean;
}

export const useUi = create<UiState>(() => ({
  menu: null,
  panel: null,
  overview: 'off',
  dialogs: [],
  fileChooser: null,
  switcher: null,
  renamingDesktop: null,
  dragging: false,
}));

export function openMenu(e: { clientX: number; clientY: number }, items: MenuItem[], popover = false) {
  useUi.setState({ menu: { x: e.clientX, y: e.clientY, items, popover } });
}
/** Opens a popover menu below the given element (headerbar "hamburger" buttons). */
export function openPopover(el: HTMLElement, items: MenuItem[]) {
  const r = el.getBoundingClientRect();
  useUi.setState({ menu: { x: r.left + r.width / 2, y: r.bottom + 6, items, popover: true } });
}
export const closeMenu = () => useUi.setState({ menu: null });

export function togglePanel(p: Exclude<Panel, null>) {
  useUi.setState((s) => ({ panel: s.panel === p ? null : p, menu: null, overview: 'off' }));
}
export const closePanels = () => useUi.setState({ panel: null });

export function setOverview(o: Overview) {
  useUi.setState({ overview: o, panel: null, menu: null });
}
export function toggleOverview(target: Exclude<Overview, 'off'> = 'windows') {
  const cur = useUi.getState().overview;
  setOverview(cur === target ? 'off' : target);
}

export function showDialog(spec: Omit<DialogSpec, 'resolve'>): Promise<{ id: string; value?: string }> {
  return new Promise((resolve) => {
    const d: DialogSpec = {
      ...spec,
      resolve: (id, value) => {
        useUi.setState((s) => ({ dialogs: s.dialogs.filter((x) => x !== d) }));
        resolve({ id, value });
      },
    };
    useUi.setState((s) => ({ dialogs: [...s.dialogs, d] }));
  });
}

export const alertDialog = (title: string, message: ReactNode) =>
  showDialog({ title, message, buttons: [{ id: 'ok', label: 'OK', style: 'suggested' }] });

export async function promptDialog(title: string, message: ReactNode, value: string, ok = 'OK') {
  const dot = value.lastIndexOf('.');
  const r = await showDialog({
    title,
    message,
    input: { value, select: [0, dot > 0 ? dot : value.length] },
    buttons: [
      { id: 'cancel', label: 'Cancel' },
      { id: 'ok', label: ok, style: 'suggested' },
    ],
  });
  return r.id === 'ok' ? (r.value ?? '') : null;
}

export function chooseFile(spec: Omit<FileChooserSpec, 'resolve'>) {
  return new Promise<{ dirId: string; name: string; nodeId?: string } | null>((resolve) => {
    useUi.setState({
      fileChooser: {
        ...spec,
        resolve: (r) => {
          useUi.setState({ fileChooser: null });
          resolve(r);
        },
      },
    });
  });
}
