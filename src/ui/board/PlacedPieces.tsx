import React, { useMemo } from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { PlacedPiece } from '../../types';
import { PURE_BLACK } from '../colors';
import { cellsOf, SIDE, squares } from '../pieceArt';
import { PieceTiles } from '../PieceTiles';
import { flightStyle, shadowStyle, type Flight } from './flights';

type Props = {
  move: PlacedPiece;
  /** Squares whose lower edge shows, as "x,y x,y" (see `openEdges`). */
  edges: string;
  cell: number;
  boardPx: number;
  flight?: Flight;
  /** Someone else won: step back. */
  dim?: boolean;
};

const DIM = { opacity: 0.38 };

/**
 * One placed piece. Memoized, as a full board has over sixty and they stay
 * as they are while others land.
 */
export const PieceView = React.memo(function PieceView({
  move,
  edges,
  cell,
  boardPx,
  flight,
  dim = false,
}: Props) {
  const cells = useMemo(() => cellsOf(move.shape), [move.shape]);
  const open = useMemo(
    () =>
      edges
        ? edges.split(' ').map((k) => {
            const [x, y] = k.split(',').map(Number);
            return { x, y };
          })
        : [],
    [edges],
  );
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: move.at.x * cell, top: move.at.y * cell },
        flight && flightStyle(flight, move, cell, boardPx),
        dim && DIM,
      ]}
    >
      <Svg
        width={move.shape[0].length * cell}
        height={(move.shape.length + SIDE) * cell}
      >
        <PieceTiles
          cells={cells}
          edges={open}
          cell={cell}
          player={move.player}
        />
      </Svg>
    </Animated.View>
  );
});

/** The shadow a piece throws on the cells: under all the pieces. */
export const PieceShadow = React.memo(function PieceShadow({
  move,
  cell,
  boardPx,
  flight,
}: Omit<Props, 'edges' | 'dim'>) {
  const d = useMemo(
    () => squares(cellsOf(move.shape), cell, 0.12, 0.26),
    [move.shape, cell],
  );
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: move.at.x * cell, top: move.at.y * cell },
        flight && shadowStyle(flight, move, cell, boardPx),
      ]}
    >
      <Svg
        width={(move.shape[0].length + 0.3) * cell}
        height={(move.shape.length + 0.4) * cell}
      >
        <Path d={d} fill={PURE_BLACK} fillOpacity={0.42} />
      </Svg>
    </Animated.View>
  );
});

/**
 * For each move, the squares with nothing below them when it was placed: only
 * there does a tile's edge show. (Pieces that come later cover it.)
 */
export function openEdges(moves: PlacedPiece[]): string[] {
  const filled = new Set<string>();
  return moves.map(({ shape, at }) => {
    const cells = cellsOf(shape);
    cells.forEach((c) => filled.add(`${c.x + at.x},${c.y + at.y}`));
    return cells
      .filter((c) => !filled.has(`${c.x + at.x},${c.y + at.y + 1}`))
      .map((c) => `${c.x},${c.y}`)
      .join(' ');
  });
}

const styles = StyleSheet.create({
  piece: { pointerEvents: 'none', position: 'absolute' },
});
