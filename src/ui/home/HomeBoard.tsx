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
import { homeGrid, homePieces, HomePiece, menuPanel } from './homeLayout';

/** Delay between two pieces landing, and how long one takes to settle. */
const STAGGER_MS = 90;
const LAND_MS = 220;
/** Space between the menu and the edge of its panel, at the least. */
const PANEL_PAD = 12;
/** How opaque a landed piece is: dimmed, so the menu stands out. */
const PIECE_OPACITY = 0.55;

type Props = {
  width: number;
  height: number;
  /** The menu's measured size, centred in the window; null until known. */
  menu: { width: number; height: number } | null;
};

/**
 * Decorative backdrop for the home screen: an empty board filling the window
 * with the four colours' opening moves in their corners. The pieces land once,
 * in turn order, when the screen opens (instantly if the system asks for
 * reduced motion). The menu sits on a panel of whole cells, and the openings
 * keep a cell clear of it, so on small windows a corner shows fewer pieces.
 * Hidden from screen readers and never takes touches.
 */
export const HomeBoard: React.FC<Props> = ({ width, height, menu }) => {
  const pal = usePalette();
  const grid = useMemo(() => homeGrid(width, height), [width, height]);
  const menuW = menu?.width;
  const menuH = menu?.height;
  const panel = useMemo(
    () =>
      menuW === undefined || menuH === undefined
        ? null
        : menuPanel(grid, menuW, menuH, PANEL_PAD),
    [grid, menuW, menuH],
  );
  // A menu too tall for the grid gets no panel: then no corner is clear of it.
  const keepOut = useMemo(
    () =>
      panel ??
      (menu ? { col: 0, row: 0, cols: grid.cols, rows: grid.rows } : null),
    [panel, menu, grid.cols, grid.rows],
  );
  const pieces = useMemo(
    () => (keepOut ? homePieces(grid.cols, grid.rows, keepOut) : []),
    [grid.cols, grid.rows, keepOut],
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
      {panel && (
        <View
          style={[
            styles.panel,
            {
              backgroundColor: pal.homePanel,
              borderColor: pal.grid,
              left: panel.col * grid.cell,
              top: panel.row * grid.cell,
              width: panel.cols * grid.cell + 1,
              height: panel.rows * grid.cell + 1,
            },
          ]}
        />
      )}
      {pieces.map((p) => (
        // Keyed by corner and round: a piece keeps its animation when the
        // menu grows (Resume appears) and a later piece has to go.
        <LandingPiece key={`${p.id}-${p.round}`} piece={p} cell={grid.cell} />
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
      // Round by round in turn order, from the corner and round alone, so
      // pieces dropped elsewhere don't restart this one.
      delay: 150 + (piece.round * 4 + piece.id) * STAGGER_MS,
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
  }, [progress, piece.round, piece.id]);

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
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, PIECE_OPACITY],
          }),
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
  panel: {
    borderWidth: 1,
    position: 'absolute',
  },
  piece: {
    position: 'absolute',
  },
  root: {
    position: 'absolute',
  },
});
