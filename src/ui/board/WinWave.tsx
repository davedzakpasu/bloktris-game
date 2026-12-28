import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { PlacedPiece } from '../../types';
import { PURE_BLACK, PURE_WHITE } from '../colors';
import { cellsOf, SIDE, squares } from '../pieceArt';
import { PieceTiles } from '../PieceTiles';

/** Let the result show before the board answers it. */
const WAIT_MS = 150;
/** Between one piece and the next, less when there are many. */
const STEP_MS = 45;
const MAX_WAVE_MS = 900;
/** How long a piece is up. */
const HOP_MS = 480;

// Up and down again, as a sine.
const HOP = [0, 0.25, 0.5, 0.75, 1];
const HEIGHT = [0, 0.71, 1, 0.71, 0];

/** A copy of a placed piece, which hops and flashes over the piece itself. */
const Hop: React.FC<{
  move: PlacedPiece;
  cell: number;
  time: Animated.Value;
  start: number;
}> = ({ move, cell, time, start }) => {
  const cells = useMemo(() => cellsOf(move.shape), [move.shape]);
  const up = (peak: number, rest = 0) =>
    time.interpolate({
      inputRange: HOP.map((h) => start + h * HOP_MS),
      outputRange: HEIGHT.map((h) => rest + h * (peak - rest)),
      extrapolate: 'clamp',
    });
  // Only there while it hops, so that it never covers the piece at rest.
  const opacity = time.interpolate({
    inputRange: [start, start + 1, start + HOP_MS - 1, start + HOP_MS],
    outputRange: [0, 1, 1, 0],
    extrapolate: 'clamp',
  });
  const width = move.shape[0].length * cell;
  const height = move.shape.length * cell;
  const roomy = { width: width + cell * 0.4, height: height + cell * 0.6 };
  return (
    <Animated.View
      testID="win-hop"
      style={[
        styles.layer,
        {
          height,
          left: move.at.x * cell,
          opacity,
          top: move.at.y * cell,
          transform: [{ translateY: up(cell * -0.22) }, { scale: up(1.14, 1) }],
          width,
        },
      ]}
    >
      <Svg {...roomy} style={styles.layer}>
        <Path
          d={squares(cells, cell, 0.14, 0.4)}
          fill={PURE_BLACK}
          fillOpacity={0.35}
        />
        <PieceTiles cells={cells} cell={cell} player={move.player} />
      </Svg>
      <Animated.View style={[styles.layer, { opacity: up(0.5) }]}>
        <Svg width={width} height={height + SIDE * cell}>
          <Path d={squares(cells, cell)} fill={PURE_WHITE} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
};

/** The winner's pieces light up one after the other, as they were played. */
export const WinWave: React.FC<{ moves: PlacedPiece[]; cell: number }> = ({
  moves,
  cell,
}) => {
  const step = Math.min(STEP_MS, MAX_WAVE_MS / Math.max(1, moves.length));
  const total = WAIT_MS + step * moves.length + HOP_MS;
  const time = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);
  useEffect(() => {
    // One value for all of them, however many there are.
    const run = Animated.timing(time, {
      toValue: total,
      duration: total,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    run.start(({ finished }) => {
      if (finished) setDone(true);
    });
    return () => run.stop();
  }, []);
  if (done) return null;
  return moves.map((move, i) => (
    <Hop
      key={`${move.at.x},${move.at.y},${move.pieceId}`}
      move={move}
      cell={cell}
      time={time}
      start={WAIT_MS + i * step}
    />
  ));
};

const styles = StyleSheet.create({
  layer: { left: 0, pointerEvents: 'none', position: 'absolute', top: 0 },
});
