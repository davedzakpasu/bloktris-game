import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameState } from './types';

// AsyncStorage is backed by native storage on iOS/Android and by
// window.localStorage on web, under this same key.
const KEY = 'bloktris.match.v1';

export async function saveMatch(state: GameState) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('[persist] save failed', e);
  }
}

/**
 * Returns the raw parsed save, or null. It is untrusted (old app versions,
 * hand-edited storage): pass it through the HYDRATE action, which sanitizes.
 */
export async function loadMatch(): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('[persist] load failed', e);
    return null;
  }
}

export async function clearMatch() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch (e) {
    console.warn('[persist] clear failed', e);
  }
}
