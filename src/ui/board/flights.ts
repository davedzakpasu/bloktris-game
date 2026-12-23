import { Animated, Easing, Platform } from 'react-native';
import { PLAYER_CORNERS } from '../../rules';
import type { PlacedPiece } from '../../types';

/**
 * How pieces reach the board. One value runs from 0 (off the table, at the
 * player's corner) through HOVER (over its spot) to 1 (down); a piece placed
 * by hand starts just above its spot.
 */
const HOVER = 0.76;
const HELD = 0.9;
const FLY_MS = 470;
const DROP_MS = 150;
/** How long a bot's piece is in the air. */
export const FLIGHT_MS = FLY_MS + DROP_MS;

export type Flight = { value: Animated.Value; fromHand: boolean };

export const newFlight = (fromHand: boolean): Flight => ({
  value: new Animated.Value(fromHand ? HELD : 0),
  fromHand,
});

const useNativeDriver = Platform.OS !== 'web';

export function fly({ value, fromHand }: Flight, onLand: () => void) {
  const drop = Animated.timing(value, {
    toValue: 1,
    duration: DROP_MS,
    easing: Easing.in(Easing.quad),
    useNativeDriver,
  });
  const whole = fromHand
    ? drop
    : Animated.sequence([
        Animated.timing(value, {
          toValue: HOVER,
          duration: FLY_MS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver,
        }),
        drop,
      ]);
  whole.start(({ finished }) => {
    if (finished) onLand();
  });
  return whole;
}

/** The piece's own movement, for a move on a board with this cell size. */
export function flightStyle(
  { value }: Flight,
  move: PlacedPiece,
  cell: number,
  boardPx: number,
) {
  const corner = PLAYER_CORNERS[move.player];
  const midX = (move.at.x + move.shape[0].length / 2) * cell;
  const midY = (move.at.y + move.shape.length / 2) * cell;
  const from = (side: number, mid: number) =>
    (side ? boardPx * 1.16 : boardPx * -0.16) - mid;
  const at = (outputRange: number[] | string[]) =>
    value.interpolate({
      inputRange: [0, HOVER, 1],
      outputRange: outputRange as number[],
    });
  return {
    transform: [
      { translateX: at([from(corner.x, midX), 0, 0]) },
      { translateY: at([from(corner.y, midY), -cell * 0.7, 0]) },
      { scale: at([1.5, 1.3, 1]) },
      {
        rotate: at([move.player === 2 ? '-50deg' : '50deg', '0deg', '0deg']),
      },
    ],
  };
}

/** Its shadow: fainter and further away the higher the piece is. */
export function shadowStyle(
  flight: Flight,
  move: PlacedPiece,
  cell: number,
  boardPx: number,
) {
  const off = flight.value.interpolate({
    inputRange: [0, HOVER, 1],
    outputRange: [cell * 1.4, cell * 1.1, 0],
  });
  return {
    opacity: flight.value.interpolate({
      inputRange: [0, HOVER, 1],
      outputRange: [0.3, 0.5, 1],
    }),
    transform: [
      { translateX: off },
      { translateY: off },
      ...flightStyle(flight, move, cell, boardPx).transform,
    ],
  };
}
