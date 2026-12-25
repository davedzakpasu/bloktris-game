import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { GameState, PlayerId } from '../../types';
import { describeMove } from './moveWords';

/**
 * Tells screen readers what was played: "Yellow placed 5 squares, top right."
 * Nothing shows. It gets the match as it looks on the board, so a bot's piece
 * is called once it is down.
 */
export const MoveCall: React.FC<{
  state: GameState;
  you: PlayerId | null;
  /** Nobody waits for each move, as when going straight to the result. */
  silent: boolean;
}> = ({ state, you, silent }) => {
  const { history } = state;
  const called = useRef(history.length);
  const [words, setWords] = useState('');

  useEffect(() => {
    const fresh = history.slice(called.current);
    called.current = history.length; // fewer again after a rematch
    if (silent || !fresh.length) return;
    const said = fresh.map((m) => describeMove(m, state.players, you));
    if (Platform.OS === 'web') setWords(said.join(' '));
    else AccessibilityInfo.announceForAccessibility(said.join(' '));
  }, [history, silent]);

  return Platform.OS === 'web' ? (
    <View aria-live="polite" style={styles.unseen}>
      <Text>{words}</Text>
    </View>
  ) : null;
};

const styles = StyleSheet.create({
  unseen: {
    height: 1,
    opacity: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
    width: 1,
  },
});
