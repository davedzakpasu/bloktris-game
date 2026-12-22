import React from 'react';
import Svg, { Rect } from 'react-native-svg';
import { PURE_BLACK } from '../colors';
import { PlayerSymbol } from '../PlayerSymbol';
import { usePalette } from '../theme';

/** The four players' tiles in a square, each in its corner of the board. */
export const PlayersIcon: React.FC<{ size?: number }> = ({ size = 38 }) => {
  const pal = usePalette();
  const cell = 20;
  // Seats go round the board: top left, top right, bottom right, bottom left.
  const at = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {at.map(([x, y], id) => (
        <React.Fragment key={id}>
          <Rect
            x={x * cell + 0.5}
            y={y * cell + 0.5}
            width={cell - 1}
            height={cell - 1}
            rx={2.5}
            fill={pal.player[id].fill}
          />
          <PlayerSymbol
            id={id}
            cx={(x + 0.5) * cell}
            cy={(y + 0.5) * cell}
            cell={cell}
            color={PURE_BLACK}
            opacity={0.55}
          />
        </React.Fragment>
      ))}
    </Svg>
  );
};
