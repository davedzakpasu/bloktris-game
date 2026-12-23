import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { PLAYER_CORNERS } from '../../rules';
import type { PlayerId } from '../../types';
import { usePalette } from '../theme';

/**
 * How a match is set up once the dice have settled the order: the plates drop
 * in, in playing order, the tray slides in and the pieces are dealt into it,
 * then come the buttons. One value from 0 to 1 runs it all, each part taking
 * its own stretch of it, so it stays on the native driver.
 */
export const DEAL_MS = 1000;
const PLATES = { step: 0.09, length: 0.26 };
const PULSE_LENGTH = 0.36;

type Shift = { x?: number; y?: number };

/** Comes in from `shift` during a stretch of the deal, slowing down. */
export function arrive(
  deal: Animated.Value,
  start: number,
  length: number,
  { x = 0, y = 0 }: Shift,
) {
  // By hand, as the native driver knows no easing between two values.
  const inputRange = [0, 0.3, 0.6, 1].map((k) => start + k * length);
  const from = (d: number) =>
    deal.interpolate({
      inputRange,
      outputRange: [d, d * 0.34, d * 0.06, 0],
      extrapolate: 'clamp',
    });
  return {
    opacity: deal.interpolate({
      inputRange,
      outputRange: [0, 0.66, 0.94, 1],
      extrapolate: 'clamp',
    }),
    transform: [{ translateX: from(x) }, { translateY: from(y) }],
  };
}

/** From the top on phones, from the side when the column is beside the board. */
export const plateArrives = (deal: Animated.Value, i: number, wide: boolean) =>
  arrive(deal, i * PLATES.step, PLATES.length, wide ? { x: 70 } : { y: -24 });
export const trayArrives = (deal: Animated.Value, wide: boolean) =>
  arrive(deal, 0.28, 0.26, wide ? { x: 70 } : { y: 60 });
export const buttonsArrive = (deal: Animated.Value, wide: boolean) =>
  arrive(deal, 0.7, 0.3, wide ? { x: 50 } : { y: 40 });
/** `i` counts from the left; a wrapped tray has more pieces to get through. */
export const pieceArrives = (deal: Animated.Value, i: number, grid: boolean) =>
  arrive(deal, 0.4 + Math.min(0.4, i * (grid ? 0.02 : 0.045)), 0.2, { y: -18 });

/**
 * Runs the deal when the dice are done. `dealing` lasts until everything is in
 * place; a match without a roll before it (resumed) is there at once.
 */
export function useDeal(rolling: boolean, still: boolean) {
  const deal = useRef(new Animated.Value(rolling ? 0 : 1)).current;
  const [dealing, setDealing] = useState(rolling);
  useEffect(() => {
    if (rolling) {
      deal.setValue(0);
      setDealing(true);
      return;
    }
    if (!dealing) return;
    if (still) {
      deal.setValue(1);
      setDealing(false);
      return;
    }
    const run = Animated.timing(deal, {
      toValue: 1,
      duration: DEAL_MS,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    // A frame later: the parts are drawn first, out of sight, and those they
    // replace have let go of the value.
    const frame = requestAnimationFrame(() =>
      run.start(({ finished }) => finished && setDealing(false)),
    );
    return () => {
      cancelAnimationFrame(frame);
      run.stop();
    };
  }, [rolling]);
  return { deal, dealing: rolling || dealing };
}

/** A ring from the player's starting corner, as their plate arrives. */
export const CornerPulse: React.FC<{
  deal: Animated.Value;
  player: PlayerId;
  cell: number;
}> = ({ deal, player, cell }) => {
  const pal = usePalette();
  const corner = PLAYER_CORNERS[player];
  const start = player * PLATES.step + PLATES.length * 0.6;
  const during = [0, 0.15, 1].map((k) => start + k * PULSE_LENGTH);
  return (
    <Animated.View
      testID="corner-pulse"
      style={[
        styles.pulse,
        {
          borderColor: pal.player[player].ring,
          borderRadius: cell * 0.2,
          borderWidth: Math.max(2, cell * 0.12),
          height: cell,
          left: corner.x * cell,
          opacity: deal.interpolate({
            inputRange: during,
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          }),
          top: corner.y * cell,
          transform: [
            {
              scale: deal.interpolate({
                inputRange: during,
                outputRange: [1, 1.3, 3.2],
                extrapolate: 'clamp',
              }),
            },
          ],
          width: cell,
        },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  pulse: { pointerEvents: 'none', position: 'absolute' },
});
