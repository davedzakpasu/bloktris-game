import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BotLevel } from './types';

/** The player's best score against bots at each level, on this device. */
export const BEST_KEY = 'bloktris.best.v1';

type Best = Partial<Record<BotLevel, number>>;

async function load(): Promise<Best> {
  const raw = await AsyncStorage.getItem(BEST_KEY);
  const saved: unknown = raw ? JSON.parse(raw) : null;
  if (!saved || typeof saved !== 'object') return {};
  return Object.fromEntries(
    Object.entries(saved).filter(([, v]) => Number.isInteger(v)),
  );
}

/**
 * Records a finished match and returns the best score before it (undefined
 * for the first one). Null when storage fails: then there is nothing to say.
 */
export async function recordScore(
  level: BotLevel,
  score: number,
): Promise<number | undefined | null> {
  try {
    const best = await load().catch((): Best => ({}));
    const before = best[level];
    if (before === undefined || score > before) {
      await AsyncStorage.setItem(
        BEST_KEY,
        JSON.stringify({ ...best, [level]: score }),
      );
    }
    return before;
  } catch (e) {
    console.debug('[best] save failed:', e);
    return null;
  }
}
