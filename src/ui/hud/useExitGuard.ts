import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';
import { saveMatch } from '../../persist';
import { isResumable } from '../../state/reducer';
import type { GameState } from '../../types';

/**
 * Guards leaving a match that is under way: Home asks for confirmation first,
 * so does Android's hardware Back, and on web the browser warns before a
 * reload or close. Leaving saves the match so it can be resumed, except
 * `online`, where a bot plays on.
 */
export function useExitGuard(
  state: GameState,
  onExitHome?: () => void,
  online = false,
) {
  // From the end of the dice roll on; the roll has its own way out. Online,
  // others are waiting from the start.
  const isMidGame = online ? !state.winnerIds : isResumable(state);

  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  // Keep the latest callback and state for the deferred exit below.
  const latest = useRef({ onExitHome, state });
  latest.current = { onExitHome, state };

  const requestExit = () => {
    if (!onExitHome) return;
    if (isMidGame) setConfirmExitOpen(true);
    else onExitHome();
  };

  const cancelExit = () => setConfirmExitOpen(false);

  const confirmExit = () => {
    setConfirmExitOpen(false);
    // Leave on the next frame so the dialog can close cleanly.
    requestAnimationFrame(() => {
      const { onExitHome: exit, state: now } = latest.current;
      if (!exit) return;
      try {
        if (!online) saveMatch(now);
        exit();
      } catch (e) {
        console.error('onExitHome threw:', e);
      }
    });
  };

  // Android hardware Back → confirm
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isMidGame && !confirmExitOpen) {
        setConfirmExitOpen(true);
        return true; // handled
      }
      return false;
    });
    return () => sub.remove();
  }, [isMidGame, confirmExitOpen]);

  // Web: warn on reload or close while a match is under way
  useEffect(() => {
    if (Platform.OS !== 'web' || !isMidGame) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isMidGame]);

  return { confirmExitOpen, requestExit, confirmExit, cancelExit };
}
