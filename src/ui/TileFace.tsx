import React from 'react';
import { Path, Rect } from 'react-native-svg';
import { PURE_BLACK, PURE_WHITE } from './colors';

type Props = {
  x: number;
  y: number;
  cell: number;
  fill: string;
  /** The line between tiles. */
  stroke: string;
};

/**
 * One square of a piece seen from above, inside an <Svg>: a thick tile with
 * the light on its top and left edges, like the ones on the home screen.
 */
export const TileFace: React.FC<Props> = ({ x, y, cell, fill, stroke }) => {
  const b = Math.max(1.5, cell * 0.1);
  const far = cell - b;
  return (
    <>
      <Rect
        x={x}
        y={y}
        width={cell}
        height={cell}
        fill={fill}
        stroke={stroke}
      />
      <Path
        d={`M${x} ${y}h${cell}l${-b} ${b}h${b - far}v${far - b}l${-b} ${b}Z`}
        fill={PURE_WHITE}
        fillOpacity={0.3}
      />
      <Path
        d={`M${x + cell} ${y + cell}h${-cell}l${b} ${-b}h${far - b}v${b - far}l${b} ${-b}Z`}
        fill={PURE_BLACK}
        fillOpacity={0.28}
      />
    </>
  );
};
