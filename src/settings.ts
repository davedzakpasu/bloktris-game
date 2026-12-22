import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** What the player can turn off, per device. */
export type Settings = { sound: boolean; vibration: boolean };

export const SETTINGS_KEY = 'bloktris.settings.v1';

let settings: Settings = { sound: true, vibration: true };
let changed = false;
const listeners = new Set<() => void>();

function update(next: Settings) {
  settings = next;
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

/** The current settings, for code outside React (sfx, haptics). */
export const getSettings = () => settings;

export const useSettings = () =>
  useSyncExternalStore(subscribe, getSettings, getSettings);

export function setSetting(key: keyof Settings, on: boolean) {
  changed = true;
  update({ ...settings, [key]: on });
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch((e) =>
    console.debug('[settings] save failed:', e),
  );
}

/** Reads the saved settings; anything missing or unreadable stays on. */
export async function loadSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const saved: unknown = raw ? JSON.parse(raw) : null;
    // A switch flipped while this was loading wins.
    if (changed || !saved || typeof saved !== 'object') return;
    const { sound, vibration } = saved as Record<string, unknown>;
    update({ sound: sound !== false, vibration: vibration !== false });
  } catch (e) {
    console.debug('[settings] load failed:', e);
  }
}
