import React, { useEffect, useMemo, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { PURE_BLACK } from '../colors';
import { PlayerSymbol } from '../PlayerSymbol';
import { usePalette } from '../theme';
import { homeGrid, homePieces, HomePiece } from './homeLayout';

/** Delay between two pieces landing, and how long one takes to settle. */
const STAGGER_MS = 90;
const LAND_MS = 220;

type Props = { width: number; height: number };

/**
 * Decorative backdrop for the home screen: an empty board filling the window
 * with the four colours' opening moves in their corners. The pieces land once,
 * in turn order, when the screen opens (instantly if the system asks for
 * reduced motion). Hidden from screen readers and never takes touches.
 */
export const HomeBoard: React.FC<Props> = ({ width, height }) => {
  const pal = usePalette();
  const grid = useMemo(() => homeGrid(width, height), [width, height]);
  const pieces = useMemo(
    () => homePieces(grid.cols, grid.rows),
    [grid.cols, grid.rows],
  );

  const gridLines = useMemo(() => {
    const w = grid.cols * grid.cell;
    const h = grid.rows * grid.cell;
    return (
      <Svg
        width={w}
        height={h}
        // @ts-expect-error -- web-only SVG attribute, missing from SvgProps
        shapeRendering="crispEdges"
      >
        <Rect x={0} y={0} width={w} height={h} fill={pal.cellBg} />
        {Array.from({ length: grid.cols + 1 }, (_, i) => (
          <Line
            key={`v-${i}`}
            x1={i * grid.cell}
            y1={0}
            x2={i * grid.cell}
            y2={h}
            stroke={pal.grid}
            strokeWidth={1}
            opacity={0.6}
          />
        ))}
        {Array.from({ length: grid.rows + 1 }, (_, i) => (
          <Line
            key={`h-${i}`}
            x1={0}
            y1={i * grid.cell}
            x2={w}
            y2={i * grid.cell}
            stroke={pal.grid}
            strokeWidth={1}
            opacity={0.6}
          />
        ))}
      </Svg>
    );
  }, [grid, pal.cellBg, pal.grid]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.root,
        {
          left: grid.left,
          top: grid.top,
          width: grid.cols * grid.cell,
          height: grid.rows * grid.cell,
        },
      ]}
    >
      {gridLines}
      {pieces.map((p) => (
        <LandingPiece key={p.order} piece={p} cell={grid.cell} />
      ))}
    </View>
  );
};

const LandingPiece: React.FC<{ piece: HomePiece; cell: number }> = ({
  piece,
  cell,
}) => {
  const pal = usePalette();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: LAND_MS,
      delay: 150 + piece.order * STAGGER_MS,
      useNativeDriver: Platform.OS !== 'web',
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) progress.setValue(1);
        else anim.start();
      });
    return () => {
      cancelled = true;
      anim.stop();
    };
  }, [progress, piece.order]);

  const xs = piece.cells.map((c) => c.x);
  const ys = piece.cells.map((c) => c.y);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = (Math.max(...xs) - x0 + 1) * cell;
  const h = (Math.max(...ys) - y0 + 1) * cell;
  const fill = pal.player[piece.id].fill;

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: x0 * cell,
          top: y0 * cell,
          width: w,
          height: h,
          opacity: progress,
          transform: [
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [1.25, 1],
              }),
            },
          ],
        },
      ]}
    >
      <Svg width={w} height={h}>
        {piece.cells.map((c) => {
          const x = (c.x - x0) * cell;
          const y = (c.y - y0) * cell;
          return (
            <React.Fragment key={`${c.x}-${c.y}`}>
              <Rect
                x={x}
                y={y}
                width={cell}
                height={cell}
                fill={fill}
                stroke={pal.grid}
              />
              <PlayerSymbol
                id={piece.id}
                cx={x + cell / 2}
                cy={y + cell / 2}
                cell={cell}
                color={PURE_BLACK}
              />
            </React.Fragment>
          );
        })}
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
  },
  root: {
    position: 'absolute',
  },
});
