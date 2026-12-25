import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/** What takes a seat back after a reload or a restart. */
export type SavedSeat = { code: string; token: string };

const KEY = 'bloktris.room.v1';

/** On web each tab is a player of its own, so not in localStorage. */
const store = () =>
  Platform.OS === 'web' ? window.sessionStorage : AsyncStorage;

export async function loadSeat(): Promise<SavedSeat | null> {
  try {
    const raw = await store().getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<SavedSeat> | null) : null;
    return typeof saved?.code === 'string' && typeof saved.token === 'string'
      ? { code: saved.code, token: saved.token }
      : null;
  } catch {
    return null;
  }
}

export async function saveSeat(seat: SavedSeat | null) {
  try {
    if (seat) await store().setItem(KEY, JSON.stringify(seat));
    else await store().removeItem(KEY);
  } catch (e) {
    console.debug('[online] seat not saved:', e);
  }
}
