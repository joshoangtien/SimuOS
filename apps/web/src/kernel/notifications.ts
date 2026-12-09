import { create } from 'zustand';

export interface Notification {
  id: string;
  appId: string;
  title: string;
  body: string;
  time: number;
  /** Whether the toast popup is still visible. */
  toast: boolean;
}

export const useNotifications = create<{ items: Notification[]; dnd: boolean }>(() => ({ items: [], dnd: false }));

export function notify(appId: string, title: string, body = '') {
  const id = crypto.randomUUID();
  const toast = !useNotifications.getState().dnd;
  useNotifications.setState((s) => ({
    items: [{ id, appId, title, body, time: Date.now(), toast }, ...s.items].slice(0, 50),
  }));
  if (toast) setTimeout(() => hideToast(id), 6000);
  return id;
}

export function hideToast(id: string) {
  useNotifications.setState((s) => ({ items: s.items.map((n) => (n.id === id ? { ...n, toast: false } : n)) }));
}

export function dismissNotification(id: string) {
  useNotifications.setState((s) => ({ items: s.items.filter((n) => n.id !== id) }));
}

export function clearNotifications() {
  useNotifications.setState({ items: [] });
}

export function setDnd(dnd: boolean) {
  useNotifications.setState({ dnd });
}
