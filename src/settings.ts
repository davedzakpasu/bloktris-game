import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LANGUAGES, type Language } from './i18n/languages';
import { cleanName } from './names';
import type { BotLevel } from './types';

/** What the player has chosen, per device. */
export type Settings = {
  sound: boolean;
  vibration: boolean;
  /** For the next match against bots; a match keeps the level it began with. */
  botLevel: BotLevel;
  /** Who last played on this device, seat by seat; '' for no name. */
  playerNames: string[];
  /** What this player is called online; '' for no name. */
  onlineName: string;
  /** What the app speaks; null follows the device. */
  language: Language | null;
};

export const SETTINGS_KEY = 'bloktris.settings.v1';

let settings: Settings = {
  sound: true,
  vibration: true,
  botLevel: 'normal',
  playerNames: ['', '', '', ''],
  onlineName: '',
  language: null,
};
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

export function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
) {
  changed = true;
  update({ ...settings, [key]: value });
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch((e) =>
    console.debug('[settings] save failed:', e),
  );
}

/** Reads the saved settings; anything missing or unreadable stays as it was. */
export async function loadSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const saved: unknown = raw ? JSON.parse(raw) : null;
    // A switch flipped while this was loading wins.
    if (changed || !saved || typeof saved !== 'object') return;
    const { sound, vibration, botLevel, playerNames, onlineName, language } =
      saved as Record<string, unknown>;
    const names: unknown[] = Array.isArray(playerNames) ? playerNames : [];
    update({
      sound: sound !== false,
      vibration: vibration !== false,
      botLevel:
        botLevel === 'easy' || botLevel === 'hard' ? botLevel : 'normal',
      playerNames: [0, 1, 2, 3].map((seat) => cleanName(names[seat])),
      onlineName: cleanName(onlineName),
      language: LANGUAGES.find((l) => l === language) ?? null,
    });
  } catch (e) {
    console.debug('[settings] load failed:', e);
  }
}
