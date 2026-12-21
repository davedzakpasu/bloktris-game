import React from 'react';
import { Circle, Line, Polygon } from 'react-native-svg';

/**
 * Each player's shape, so colours can be told apart without relying on hue
 * (red and green look alike to many colour-blind players):
 * blue ●, yellow ▲, red ✕, green ◆.
 */
type Props = {
  id: number;
  /** Centre of the cell, in the parent Svg's units. */
  cx: number;
  cy: number;
  /** Cell size; the mark scales with it. */
  cell: number;
  color: string;
  opacity?: number;
};

/** Draws player `id`'s mark inside a cell of an enclosing <Svg>. */
export const PlayerSymbol: React.FC<Props> = ({
  id,
  cx,
  cy,
  cell,
  color,
  opacity = 0.32,
}) => {
  const r = cell * 0.2;
  switch (id) {
    case 0:
      return <Circle cx={cx} cy={cy} r={r} fill={color} opacity={opacity} />;
    case 1:
      return (
        <Polygon
          points={`${cx},${cy - r * 1.15} ${cx + r * 1.1},${cy + r * 0.8} ${cx - r * 1.1},${cy + r * 0.8}`}
          fill={color}
          opacity={opacity}
        />
      );
    case 2: {
      const d = r * 0.85;
      const w = Math.max(1.2, cell * 0.09);
      return (
        <>
          <Line
            x1={cx - d}
            y1={cy - d}
            x2={cx + d}
            y2={cy + d}
            stroke={color}
            strokeWidth={w}
            strokeLinecap="round"
            opacity={opacity}
          />
          <Line
            x1={cx + d}
            y1={cy - d}
            x2={cx - d}
            y2={cy + d}
            stroke={color}
            strokeWidth={w}
            strokeLinecap="round"
            opacity={opacity}
          />
        </>
      );
    }
    default:
      return (
        <Polygon
          points={`${cx},${cy - r * 1.2} ${cx + r * 1.2},${cy} ${cx},${cy + r * 1.2} ${cx - r * 1.2},${cy}`}
          fill={color}
          opacity={opacity}
        />
      );
  }
};
