import { create } from 'zustand';
import type { ReactNode } from 'react';

export interface MenuItem {
  label?: string;
  icon?: ReactNode;
  shortcut?: string;
  onClick?: () => void;
  disabled?: boolean;
  checked?: boolean;
  /** Radio-style dot instead of a check. */
  radio?: boolean;
  submenu?: MenuItem[];
  separator?: boolean;
  danger?: boolean;
}

export interface QuickAction {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

interface Menu {
  x: number;
  y: number;
  items: MenuItem[];
  quick?: QuickAction[];
}

export type Panel = 'start' | 'quick' | 'notifications' | 'search' | null;

export interface DialogSpec {
  title: string;
  message: ReactNode;
  icon?: 'info' | 'warning' | 'error' | 'question';
  buttons: { id: string; label: string; primary?: boolean }[];
  resolve: (id: string) => void;
}

export interface FileDialogSpec {
  mode: 'open' | 'save';
  title?: string;
  defaultName?: string;
  /** Allowed extensions, e.g. ["txt"]; empty = all. */
  filters?: { label: string; exts: string[] }[];
  startDir?: string;
  resolve: (r: { dirId: string; name: string; nodeId?: string } | null) => void;
}

interface UiState {
  menu: Menu | null;
  panel: Panel;
  dialogs: DialogSpec[];
  fileDialog: FileDialogSpec | null;
  altTab: { index: number } | null;
  renamingDesktop: string | null;
}

export const useUi = create<UiState>(() => ({
  menu: null,
  panel: null,
  dialogs: [],
  fileDialog: null,
  altTab: null,
  renamingDesktop: null,
}));

export function openMenu(e: { clientX: number; clientY: number }, items: MenuItem[], quick?: QuickAction[]) {
  useUi.setState({ menu: { x: e.clientX, y: e.clientY, items, quick } });
}
export const closeMenu = () => useUi.setState({ menu: null });

export function togglePanel(p: Exclude<Panel, null>) {
  useUi.setState((s) => ({ panel: s.panel === p ? null : p, menu: null }));
}
export const closePanels = () => useUi.setState({ panel: null });

export function showDialog(spec: Omit<DialogSpec, 'resolve'>): Promise<string> {
  return new Promise((resolve) => {
    const d: DialogSpec = {
      ...spec,
      resolve: (id) => {
        useUi.setState((s) => ({ dialogs: s.dialogs.filter((x) => x !== d) }));
        resolve(id);
      },
    };
    useUi.setState((s) => ({ dialogs: [...s.dialogs, d] }));
  });
}

export const alertDialog = (title: string, message: ReactNode, icon: DialogSpec['icon'] = 'error') =>
  showDialog({ title, message, icon, buttons: [{ id: 'ok', label: 'OK', primary: true }] });

export function pickFile(spec: Omit<FileDialogSpec, 'resolve'>) {
  return new Promise<{ dirId: string; name: string; nodeId?: string } | null>((resolve) => {
    useUi.setState({
      fileDialog: {
        ...spec,
        resolve: (r) => {
          useUi.setState({ fileDialog: null });
          resolve(r);
        },
      },
    });
  });
}
