import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { usePalette } from './theme';

/**
 * The table both the home screen and the match lie on: lit from above the
 * board, dark at the edges.
 */
export const Table = React.memo(function Table({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const pal = usePalette();
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient
          id="felt"
          gradientUnits="userSpaceOnUse"
          cx={width * 0.6}
          cy={height * 0.28}
          r={Math.max(width, height) * 0.95}
        >
          <Stop offset="0" stopColor={pal.tableLit} />
          <Stop offset="0.55" stopColor={pal.feltEdge} />
          <Stop offset="1" stopColor={pal.boardBg} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#felt)" />
    </Svg>
  );
});
