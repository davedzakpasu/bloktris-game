import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import Svg, { Defs, G, Line, Path, Pattern, Rect } from 'react-native-svg';
import type { Coord, PlayerId, Shape } from '../../types';
import { PURE_BLACK, PURE_WHITE } from '../colors';
import { cellsOf, outline, squares } from '../pieceArt';
import { PieceTiles } from '../PieceTiles';
import { usePalette } from '../theme';

const PAD = 4; // room for the outline and the shadow

/** The held piece on the board: green outline when legal, red hatching if not. */
export const Ghost: React.FC<{
  shape: Shape;
  at: Coord;
  player: PlayerId;
  ok: boolean;
  cell: number;
}> = ({ shape, at, player, ok, cell }) => {
  const pal = usePalette();
  const cells = useMemo(() => cellsOf(shape), [shape]);

  // A short shake on every illegal spot.
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (ok) return;
    const to = (toValue: number, duration: number) =>
      Animated.timing(shake, {
        toValue,
        duration,
        useNativeDriver: Platform.OS !== 'web',
      });
    const run = Animated.sequence([to(2, 40), to(-2, 60), to(0, 60)]);
    run.start();
    return () => {
      run.stop();
      shake.setValue(0);
    };
  }, [ok, at.x, at.y, shape, shake]);

  return (
    <Animated.View
      style={[
        styles.ghost,
        {
          left: at.x * cell - PAD,
          top: at.y * cell - PAD,
          transform: [{ translateX: shake }],
        },
      ]}
    >
      <Svg
        width={shape[0].length * cell + PAD * 2 + cell * 0.4}
        height={shape.length * cell + PAD * 2 + cell * 0.5}
      >
        <Defs>
          <Pattern
            id="ghostBadStripes"
            patternUnits="userSpaceOnUse"
            width={8}
            height={8}
            patternTransform="rotate(45)"
          >
            <Rect width={8} height={8} fill={pal.ghostBad} opacity={0.6} />
            <Line
              x1={0}
              y1={0}
              x2={0}
              y2={8}
              stroke={PURE_WHITE}
              strokeWidth={4}
              opacity={0.4}
            />
          </Pattern>
        </Defs>
        <G x={PAD} y={PAD}>
          {ok ? (
            <>
              <Path
                d={squares(cells, cell, 0.25, 0.4)}
                fill={PURE_BLACK}
                fillOpacity={0.42}
              />
              <PieceTiles
                cells={cells}
                cell={cell}
                player={player}
                opacity={0.88}
              />
            </>
          ) : (
            <Path d={squares(cells, cell)} fill="url(#ghostBadStripes)" />
          )}
          <Path
            d={outline(cells, cell)}
            stroke={ok ? pal.ghostOk : PURE_WHITE}
            strokeWidth={Math.max(2.5, cell * 0.13)}
            strokeLinecap="square"
            fill="none"
          />
        </G>
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  ghost: { pointerEvents: 'none', position: 'absolute' },
});
