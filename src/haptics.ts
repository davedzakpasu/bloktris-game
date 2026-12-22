import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getSettings } from './settings';

// Haptics are a nicety on phones: no-ops on web, and failures (no vibration
// motor, haptics turned off) never reach the game. The player can turn them
// off in Settings.
const enabled = () =>
  (Platform.OS === 'ios' || Platform.OS === 'android') &&
  getSettings().vibration;

/** A light tap when a piece lands. */
export function hapticPlace() {
  if (!enabled()) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch((e) =>
    console.debug('[haptics] place failed', e),
  );
}

/** A faint knock each time the rolling die hits the table. */
export function hapticDie() {
  if (!enabled()) return;
  Haptics.selectionAsync().catch((e) =>
    console.debug('[haptics] die failed', e),
  );
}

/** An error buzz for a move the rules don't allow. */
export function hapticInvalid() {
  if (!enabled()) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch((e) =>
    console.debug('[haptics] invalid failed', e),
  );
}
