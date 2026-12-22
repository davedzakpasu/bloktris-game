import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';
import { BOARD_SIZE } from '../constants';
import { useGame } from '../GameProvider';
import { isLegalMove, PLAYER_CORNERS } from '../rules';
import type { Coord, Orientation, PlacedPiece } from '../types';
import { PURE_BLACK, PURE_WHITE, TRANSPARENT } from './colors';
import { PlayerSymbol } from './PlayerSymbol';
import { dragLift, ghostCovers, ghostTopLeft } from './hudUtils';
import { usePalette } from './theme';
import { TileFace } from './TileFace';

// Animated tile that "pops" when it appears. Memoized: a full board has
// hundreds, and they never change while a preview moves.
const AnimatedCell = React.memo(function AnimatedCell({
  x,
  y,
  fill,
  stroke,
  keyStr,
  cell,
  owner,
}: {
  x: number;
  y: number;
  fill: string;
  stroke: string;
  keyStr: string;
  cell: number;
  /** Whose cell: picks the colour-blind mark. */
  owner: number;
}) {
  const s = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    s.setValue(0.6);
    Animated.spring(s, {
      toValue: 1,
      friction: 6,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [keyStr]);
  return (
    <Animated.View
      style={[
        styles.animatedCell,
        {
          left: x * cell,
          top: y * cell,
          width: cell,
          height: cell,
          transform: [{ scale: s }],
        },
      ]}
    >
      <Svg width={cell} height={cell}>
        <TileFace x={0} y={0} cell={cell} fill={fill} stroke={stroke} />
        <PlayerSymbol
          id={owner}
          cx={cell / 2}
          cy={cell / 2}
          cell={cell}
          color={PURE_BLACK}
        />
      </Svg>
    </Animated.View>
  );
});

// Soft pulsing ring to indicate the required starting corner (first move)
const CornerPulse: React.FC<{
  x: number;
  y: number;
  color: string;
  cell: number;
}> = ({ x, y, color, cell }) => {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, {
          toValue: 1,
          duration: 900,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(a, {
          toValue: 0,
          duration: 900,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  const scale = a.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.35] });
  const opacity = a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });

  return (
    <Animated.View
      style={[
        styles.cornerPulse,
        {
          left: x * cell,
          top: y * cell,
          width: cell,
          height: cell,
          transform: [{ scale }],
          opacity,
        },
      ]}
    >
      <View
        style={[
          styles.cornerInner,
          { width: cell, height: cell, borderColor: color },
        ]}
      />
    </Animated.View>
  );
};

/** The board-edge segments around a placed piece (its outline, in cells). */
function pieceOutline(move: PlacedPiece) {
  const filled = new Set<string>();
  move.shape.forEach((row, y) =>
    row.forEach((v, x) => {
      if (v) filled.add(`${move.at.x + x},${move.at.y + y}`);
    }),
  );
  const segs: { x1: number; y1: number; x2: number; y2: number }[] = [];
  filled.forEach((k) => {
    const [x, y] = k.split(',').map(Number);
    if (!filled.has(`${x},${y - 1}`))
      segs.push({ x1: x, y1: y, x2: x + 1, y2: y });
    if (!filled.has(`${x},${y + 1}`))
      segs.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1 });
    if (!filled.has(`${x - 1},${y}`))
      segs.push({ x1: x, y1: y, x2: x, y2: y + 1 });
    if (!filled.has(`${x + 1},${y}`))
      segs.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1 });
  });
  return segs;
}

type BoardProps = {
  /** The held piece's preview, controlled by the HUD. */
  ghost?: { shape: Orientation; at: Coord } | null;
  /** The preview should move to this top-left cell. */
  onGhostMove?: (cell: Coord) => void;
  /** Click or tap on the preview where it already is: place it. */
  onGhostConfirm?: () => void;
  /** Cells where the current player can start a move, marked with dots. */
  hints?: Coord[];
  cellSize?: number;
};

const BoardBase: React.FC<BoardProps> = ({
  ghost,
  onGhostMove,
  onGhostConfirm,
  hints,
  cellSize = 24,
}) => {
  const CELL = cellSize;
  const { state } = useGame();
  const pal = usePalette();

  const grid = useMemo(() => state.board, [state.board]);

  const width = BOARD_SIZE * CELL;
  const height = BOARD_SIZE * CELL;

  const current = state.players[state.current];
  const showCornerCue = !!current && !current.hasPlayed;
  const corner = PLAYER_CORNERS[state.current as 0 | 1 | 2 | 3];

  // A legal preview is the player's colour, outlined, so it doesn't read as
  // a placed piece.
  const ghostFill = pal.player[state.current]?.fill ?? pal.ghostOk;

  // Is the ghost currently in a legal spot?
  const ghostOk = useMemo(() => {
    if (!ghost) return false;
    return isLegalMove(state, state.current, ghost.shape, ghost.at);
  }, [ghost, state]);

  // invalid-ghost shake
  const ghostOffset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const shouldShake = !!(ghost && !ghostOk);
    if (!shouldShake) {
      ghostOffset.stopAnimation();
      ghostOffset.setValue(0);
      return;
    }
    Animated.sequence([
      Animated.timing(ghostOffset, {
        toValue: 1,
        duration: 40,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(ghostOffset, {
        toValue: -1,
        duration: 60,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(ghostOffset, {
        toValue: 0,
        duration: 60,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [ghost, ghostOk]);

  const ghostShake = ghostOffset.interpolate({
    inputRange: [-1, 1],
    outputRange: [-2, 2],
  });

  // The empty grid (400 cells + lines) never changes during a match: build it
  // once per size/theme instead of on every ghost move.
  const gridLayers = useMemo(
    () => (
      <>
        {/* 1) Base grid background + cell fills */}
        <Svg width={width} height={height}>
          <Rect x={0} y={0} width={width} height={height} fill={pal.boardBg} />
          {Array.from({ length: BOARD_SIZE }, (_, y) =>
            Array.from({ length: BOARD_SIZE }, (_, x) => (
              <Rect
                key={`g-${x}-${y}`}
                x={x * CELL}
                y={y * CELL}
                width={CELL}
                height={CELL}
                fill={pal.cellBg}
              />
            )),
          )}
        </Svg>

        {/* 2) Crisp grid lines overlay */}
        <Svg
          width={width}
          height={height}
          style={styles.overlay}
          // @ts-expect-error -- web-only SVG attribute, missing from SvgProps
          shapeRendering="crispEdges"
        >
          {Array.from({ length: BOARD_SIZE + 1 }).map((_, i) => (
            <Line
              key={`v-${i}`}
              x1={i * CELL}
              y1={0}
              x2={i * CELL}
              y2={height}
              stroke={pal.grid}
              strokeWidth={1}
              opacity={0.9}
            />
          ))}
          {Array.from({ length: BOARD_SIZE + 1 }).map((_, i) => (
            <Line
              key={`h-${i}`}
              x1={0}
              y1={i * CELL}
              x2={width}
              y2={i * CELL}
              stroke={pal.grid}
              strokeWidth={1}
              opacity={0.9}
            />
          ))}
        </Svg>
      </>
    ),
    [width, height, CELL, pal.boardBg, pal.cellBg, pal.grid],
  );

  // Markers drawn over the tiles: each player's last move (the latest one
  // brightest), the starting corners of players yet to move, and the dots
  // for where the current player can play.
  const markers = useMemo(() => {
    const lastByPlayer = new Map<number, number>();
    state.history.forEach((m, i) => lastByPlayer.set(m.player, i));
    const latest = state.history.length - 1;
    return (
      <Svg width={width} height={height} style={styles.markers}>
        {[...lastByPlayer.values()].flatMap((i) =>
          pieceOutline(state.history[i]).map((s, j) => (
            <Line
              key={`last-${i}-${j}`}
              x1={s.x1 * CELL}
              y1={s.y1 * CELL}
              x2={s.x2 * CELL}
              y2={s.y2 * CELL}
              stroke={PURE_WHITE}
              strokeWidth={i === latest ? 2.5 : 1.5}
              strokeLinecap="square"
              opacity={i === latest ? 0.95 : 0.55}
            />
          )),
        )}
        {state.players.map((p) => {
          if (p.hasPlayed) return null;
          const c = PLAYER_CORNERS[p.id as 0 | 1 | 2 | 3];
          return (
            <Rect
              key={`corner-${p.id}`}
              x={c.x * CELL + 2}
              y={c.y * CELL + 2}
              width={CELL - 4}
              height={CELL - 4}
              rx={3}
              fill={pal.player[p.id].fill}
              fillOpacity={0.18}
              stroke={pal.player[p.id].fill}
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
          );
        })}
        {hints?.map((c) => (
          <Circle
            key={`hint-${c.x}-${c.y}`}
            cx={(c.x + 0.5) * CELL}
            cy={(c.y + 0.5) * CELL}
            // A hollow ring, so it doesn't read as blue's filled ● mark.
            r={Math.max(3, CELL * 0.2)}
            fill="none"
            stroke={pal.player[state.current]?.fill ?? pal.accent}
            strokeWidth={Math.max(1.5, CELL * 0.08)}
            opacity={0.9}
          />
        ))}
      </Svg>
    );
  }, [
    state.history,
    state.players,
    state.current,
    hints,
    width,
    height,
    CELL,
    pal,
  ]);

  // The preview is centred on the pointer, snapped to cells and kept on the
  // board.
  const ghostAtPoint = (px: number, py: number): Coord | null =>
    ghost ? ghostTopLeft(ghost.shape, px, py, CELL) : null;
  const sameCell = (a: Coord | null | undefined, b: Coord | null | undefined) =>
    !!a && !!b && a.x === b.x && a.y === b.y;

  // Mouse: the preview follows the pointer (see webHover), so a press that
  // starts and ends where it already is places it: one click.
  // Touch: a tap on the preview places it, a tap elsewhere moves it there,
  // and a drag carries it lifted above the finger so the finger doesn't hide
  // it (a drag never places).
  const press = useRef<{
    touch: boolean;
    x: number;
    y: number;
    onGhost: boolean;
    dragging: boolean;
  } | null>(null);
  const isTouch = (e: GestureResponderEvent) =>
    Platform.OS !== 'web' ||
    String((e.nativeEvent as { type?: string }).type ?? '').startsWith('touch');
  const onGrant = (e: GestureResponderEvent) => {
    if (!ghost) return;
    const { locationX: px, locationY: py } = e.nativeEvent;
    const touch = isTouch(e);
    const at = ghostAtPoint(px, py);
    press.current = {
      touch,
      x: px,
      y: py,
      onGhost: touch
        ? ghostCovers(
            ghost.shape,
            ghost.at,
            Math.floor(px / CELL),
            Math.floor(py / CELL),
          )
        : sameCell(at, ghost.at),
      dragging: false,
    };
    if (!touch && at) onGhostMove?.(at);
  };
  const onMove = (e: GestureResponderEvent) => {
    const p = press.current;
    if (!ghost || !p) return;
    const { locationX: px, locationY: py } = e.nativeEvent;
    if (!p.touch) {
      const at = ghostAtPoint(px, py);
      if (at) onGhostMove?.(at);
      return;
    }
    if (!p.dragging && Math.hypot(px - p.x, py - p.y) < CELL * 0.6) return;
    p.dragging = true;
    const at = ghostAtPoint(px, py - dragLift(ghost.shape, CELL));
    if (at) onGhostMove?.(at);
  };
  const onRelease = (e: GestureResponderEvent) => {
    const p = press.current;
    press.current = null;
    if (!ghost || !p) return;
    const { locationX: px, locationY: py } = e.nativeEvent;
    if (p.touch) {
      if (p.dragging) return;
      if (p.onGhost) onGhostConfirm?.();
      else {
        const at = ghostAtPoint(px, py);
        if (at) onGhostMove?.(at);
      }
      return;
    }
    const at = ghostAtPoint(px, py);
    if (at) onGhostMove?.(at);
    if (p.onGhost && sameCell(at, ghost.at)) onGhostConfirm?.();
  };
  // Web: the preview follows the mouse without a button held.
  const webHover =
    Platform.OS === 'web'
      ? {
          onPointerMove: (e: {
            nativeEvent: {
              pointerType: string;
              offsetX: number;
              offsetY: number;
            };
          }) => {
            if (e.nativeEvent.pointerType !== 'mouse') return;
            const at = ghostAtPoint(
              e.nativeEvent.offsetX,
              e.nativeEvent.offsetY,
            );
            if (at) onGhostMove?.(at);
          },
        }
      : {};

  return (
    <View style={styles.container}>
      {gridLayers}

      {/* 4) Placed tiles (animated overlay) */}
      {grid.map((row, y) =>
        row.map((owner, x) =>
          owner === null ? null : (
            <AnimatedCell
              key={`t-${x}-${y}-${owner}`}
              x={x}
              y={y}
              fill={pal.player[owner].fill}
              stroke={pal.grid}
              keyStr={`${x}-${y}-${owner}`}
              cell={CELL}
              owner={owner}
            />
          ),
        ),
      )}

      {markers}

      {/* 5) Ghost preview (draggable, shake if illegal) — now ABOVE tiles */}
      {ghost && (
        <Animated.View
          style={[
            styles.ghost,
            {
              left: ghost.at.x * CELL,
              top: ghost.at.y * CELL,
              transform: [{ translateX: ghostOk ? 0 : ghostShake }],
            },
          ]}
        >
          <Svg
            width={ghost.shape[0].length * CELL}
            height={ghost.shape.length * CELL}
          >
            {/* Striped fill for *illegal* ghost: diagonal hatching */}
            <Defs>
              <Pattern
                id="ghostBadStripes"
                patternUnits="userSpaceOnUse"
                width={8}
                height={8}
                patternTransform="rotate(45)"
              >
                {/* base tint */}
                <Rect
                  x={0}
                  y={0}
                  width={8}
                  height={8}
                  fill={pal.ghostBad}
                  opacity={0.45}
                />
                {/* repeated vertical line (rotated into diagonals by patternTransform) */}
                <Line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={8}
                  stroke={PURE_WHITE}
                  strokeWidth={2}
                  opacity={0.25}
                />
              </Pattern>
            </Defs>
            {ghost.shape.map((r, yy) =>
              r.map((v, xx) =>
                v ? (
                  <Rect
                    key={`ghost-${xx}-${yy}`}
                    x={xx * CELL}
                    y={yy * CELL}
                    width={CELL}
                    height={CELL}
                    fill={ghostOk ? ghostFill : 'url(#ghostBadStripes)'}
                    fillOpacity={ghostOk ? 0.6 : 1}
                    stroke={ghostOk ? pal.ghostOk : PURE_WHITE}
                    strokeWidth={2}
                  />
                ) : null,
              ),
            )}
          </Svg>
        </Animated.View>
      )}

      {/* 6) First-move corner pulse cue */}
      {showCornerCue && (
        <CornerPulse x={corner.x} y={corner.y} color={pal.accent} cell={CELL} />
      )}

      {/* 7) Input capture layer for dragging the ghost */}
      <View
        onStartShouldSetResponder={() => true}
        onResponderGrant={onGrant}
        onResponderMove={onMove}
        onResponderRelease={onRelease}
        {...webHover}
        testID="board-input"
        style={[styles.capture, { width, height }]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  animatedCell: {
    pointerEvents: 'none',
    position: 'absolute',
  },
  capture: {
    backgroundColor: TRANSPARENT,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cornerInner: {
    borderRadius: 4,
    borderWidth: 2,
  },
  cornerPulse: {
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
    position: 'absolute',
  },
  ghost: {
    opacity: 0.92,
    pointerEvents: 'none',
    position: 'absolute',
    zIndex: 5,
  },
  markers: {
    left: 0,
    pointerEvents: 'none',
    position: 'absolute',
    top: 0,
  },
  overlay: {
    left: 0,
    position: 'absolute',
    top: 0,
  },
});

// Re-renders only when its props or the game state change.
export const Board = React.memo(BoardBase);
