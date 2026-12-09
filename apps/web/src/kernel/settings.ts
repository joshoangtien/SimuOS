import { create } from 'zustand';
import { markSettingsDirty } from './sync';

type Settings = Record<string, unknown>;

export const useSettingsStore = create<{ values: Settings }>(() => ({ values: {} }));

export function loadSettings(values: Settings) {
  useSettingsStore.setState({ values });
}

export function getSetting<T>(key: string, fallback: T): T {
  const v = useSettingsStore.getState().values[key];
  return (v === undefined ? fallback : v) as T;
}

export function setSetting(key: string, value: unknown) {
  useSettingsStore.setState((s) => ({ values: { ...s.values, [key]: value } }));
  markSettingsDirty();
}

export function useSetting<T>(key: string, fallback: T): [T, (v: T) => void] {
  const v = useSettingsStore((s) => s.values[key]) as T | undefined;
  return [v === undefined ? fallback : v, (nv: T) => setSetting(key, nv)];
}

export const allSettings = () => useSettingsStore.getState().values;
