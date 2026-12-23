import React, { useMemo } from 'react';
import { G, Path } from 'react-native-svg';
import type { PlayerId } from '../types';
import { PURE_BLACK, PURE_WHITE } from './colors';
import { bevels, SIDE, squares, symbols } from './pieceArt';
import { usePalette } from './theme';

type Cells = readonly { x: number; y: number }[];

/** A piece's thick tiles, inside an <Svg>. */
export const PieceTiles: React.FC<{
  cells: Cells;
  /** Cell size. */
  cell: number;
  player: PlayerId;
  /** The squares whose lower edge shows; all by default. */
  edges?: Cells;
  opacity?: number;
}> = ({ cells, cell, player, edges = cells, opacity = 1 }) => {
  const { fill, side } = usePalette().player[player];
  const art = useMemo(
    () => ({
      side: squares(edges, cell, 0, SIDE),
      face: squares(cells, cell),
      lit: bevels(cells, cell, true),
      dark: bevels(cells, cell, false),
      mark: symbols(cells, cell, player),
    }),
    [cells, edges, cell, player],
  );
  return (
    <G opacity={opacity}>
      {!!art.side && <Path d={art.side} fill={side} />}
      <Path d={art.face} fill={fill} />
      <Path d={art.lit} fill={PURE_WHITE} fillOpacity={0.38} />
      <Path d={art.dark} fill={PURE_BLACK} fillOpacity={0.22} />
      {player === 2 ? (
        <Path
          d={art.mark}
          stroke={PURE_BLACK}
          strokeOpacity={0.36}
          strokeWidth={cell * 0.095}
          strokeLinecap="round"
        />
      ) : (
        <Path d={art.mark} fill={PURE_BLACK} fillOpacity={0.36} />
      )}
    </G>
  );
};
