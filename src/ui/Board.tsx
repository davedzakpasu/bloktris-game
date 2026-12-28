import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BOARD_SIZE } from '../constants';
import { useGame } from '../GameProvider';
import { isLegalMove, PLAYER_CORNERS } from '../rules';
import type { Coord, PlacedPiece, PlayerId, Shape } from '../types';
import { fly, newFlight, type Flight } from './board/flights';
import { Ghost } from './board/Ghost';
import { openEdges, PieceShadow, PieceView } from './board/PlacedPieces';
import { Sparks } from './board/Sparks';
import { WinWave } from './board/WinWave';
import { PURE_WHITE, TRANSPARENT } from './colors';
import { lastJoins } from './home/scene/demoMatch';
import { dragLift, ghostCovers, ghostTopLeft } from './hudUtils';
import { cellsOf, outline } from './pieceArt';
import { PieceTiles } from './PieceTiles';
import { usePalette } from './theme';

const NO_PAN = { touchAction: 'none' } as ViewStyle;
const ONE = [{ x: 0, y: 0 }];
/** How far the rim's edge shows under the board. */
export const RIM_DEPTH = 8;

type BoardProps = {
  cellSize: number;
  /** Width of the rim around the cells. */
  rim: number;
  /** Whose piece the preview is: the player at the device. */
  me: PlayerId;
  /** The held piece's preview, controlled by the HUD. */
  ghost?: { shape: Shape; at: Coord } | null;
  /** The preview should move to this top-left cell. */
  onGhostMove?: (cell: Coord) => void;
  /** Click or tap on the preview where it already is: place it. */
  onGhostConfirm?: (point: Coord) => void;
  /** A tap away from the preview, in cells: true when that was dealt with. */
  onSpot?: (point: Coord) => boolean;
  /** Cells where a move can start, marked with rings. */
  hints?: Coord[];
  /** Pieces fly in and drop; without it they are just there. */
  animate?: boolean;
  /** A piece touched down. */
  onLand?: (move: PlacedPiece) => void;
  /** The match is over: everyone else's pieces step back. */
  winners?: PlayerId[] | null;
  /** Their pieces light up, one after the other. */
  party?: boolean;
};

const BoardBase: React.FC<BoardProps> = ({
  cellSize: CELL,
  rim,
  me,
  ghost,
  onGhostMove,
  onGhostConfirm,
  onSpot,
  hints,
  animate = false,
  onLand,
  winners,
  party = false,
}) => {
  const { state, online } = useGame();
  const pal = usePalette();
  const { history, board } = state;
  const size = BOARD_SIZE * CELL;

  // ---------- pieces ----------
  // Squares without a move of their own (from a damaged save) are drawn as
  // single tiles, so the board always shows what the rules see.
  const moves = useMemo<PlacedPiece[]>(() => {
    const known = new Set<string>();
    history.forEach(({ shape, at }) =>
      cellsOf(shape).forEach((c) => known.add(`${c.x + at.x},${c.y + at.y}`)),
    );
    const loose = board.flatMap((row, y) =>
      row.flatMap((player, x) =>
        player === null || known.has(`${x},${y}`)
          ? []
          : [
              {
                pieceId: 'P1',
                player,
                shape: [[1]],
                at: { x, y },
              } satisfies PlacedPiece,
            ],
      ),
    );
    return loose.length ? [...history, ...loose] : history;
  }, [history, board]);
  const edges = useMemo(() => openEdges(moves), [moves]);

  // The last move flies in; the ones before it are already there.
  const matchId = state.meta?.matchId;
  const seen = useRef({ matchId, count: history.length });
  const flights = useRef(new Map<number, Flight>()).current;
  if (seen.current.matchId !== matchId || history.length < seen.current.count) {
    seen.current = { matchId, count: history.length };
    flights.clear();
  }
  const last = history.length - 1;
  if (animate && last >= seen.current.count && !flights.has(last)) {
    const { player } = history[last];
    const byHand = online
      ? player === online.you
      : !state.players[player]?.isBot;
    flights.set(last, newFlight(byHand));
  }

  /** Moves that have touched down. */
  const [landed, setLanded] = useState(history.length);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;
  const nudge = useRef(new Animated.Value(0)).current;
  const knock = (squares: number) =>
    Animated.sequence([
      Animated.timing(nudge, {
        toValue: 1 + squares * 0.35,
        duration: 45,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(nudge, {
        toValue: 0,
        duration: 90,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  useEffect(() => {
    const isNew = history.length > seen.current.count;
    seen.current = { matchId, count: history.length };
    const flight = flights.get(last);
    if (!isNew || !flight) {
      setLanded(history.length);
      if (isNew) onLandRef.current?.(history[last]);
      return;
    }
    const move = history[last];
    const run = fly(flight, () => {
      setLanded(history.length);
      knock(cellsOf(move.shape).length);
      onLandRef.current?.(move);
    });
    return () => {
      // Another move came first: this one is down at once.
      run.stop();
      flight.value.setValue(1);
    };
  }, [history, matchId]);

  const isDown = landed >= history.length;
  const joins = useMemo(
    () => (animate && isDown ? lastJoins(state) : []),
    [animate, isDown, history],
  );

  // ---------- the empty board: never changes during a match ----------
  const empty = useMemo(() => {
    const gap = CELL * 0.035;
    const w = CELL - gap * 2;
    let cells = '';
    let shade = '';
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        cells += `M${x * CELL + gap} ${y * CELL + gap}h${w}v${w}h${-w}Z`;
      }
      // The upper wall of each row of cells is in shadow.
      const top = y * CELL + gap;
      shade += `M0 ${top}h${size}v${CELL * 0.07}h${-size}Z`;
    }
    return (
      <Svg width={size} height={size}>
        <Rect width={size} height={size} fill={pal.boardGap} />
        <Path d={cells} fill={pal.boardCell} />
        <Path d={shade} fill={pal.boardGap} fillOpacity={0.7} />
      </Svg>
    );
  }, [CELL, size, pal]);

  // ---------- marks over the pieces ----------
  // What has happened since the player's last turn, the newest brightest;
  // a move is outlined once it has landed.
  const recent = useMemo(() => {
    const out: PlacedPiece[] = [];
    for (let i = Math.min(landed, history.length) - 1; i >= 0; i--) {
      if (history[i].player === me || out.length === 3) break;
      out.push(history[i]);
    }
    return out;
  }, [history, landed, me]);
  const marks = useMemo(
    () => (
      <Svg width={size} height={size} style={styles.layer}>
        {!winners &&
          recent.map((m, i) => (
            <Path
              key={`${m.player}-${m.pieceId}`}
              d={outline(
                cellsOf(m.shape).map((c) => ({
                  x: c.x + m.at.x,
                  y: c.y + m.at.y,
                })),
                CELL,
              )}
              fill="none"
              stroke={PURE_WHITE}
              strokeLinecap="square"
              strokeWidth={Math.max(i ? 1.5 : 2.5, CELL * (i ? 0.07 : 0.12))}
              opacity={i ? 0.65 : 1}
            />
          ))}
        {hints?.map((c) => (
          <Circle
            key={`hint-${c.x}-${c.y}`}
            cx={(c.x + 0.5) * CELL}
            cy={(c.y + 0.5) * CELL}
            // A hollow ring, so it doesn't read as blue's filled ● mark.
            r={CELL * (ghost ? 0.29 : 0.2)}
            fill="none"
            stroke={pal.player[me].ring}
            strokeWidth={Math.max(1.5, CELL * 0.1)}
            opacity={ghost ? 1 : 0.65}
          />
        ))}
      </Svg>
    ),
    [recent, hints, !ghost, winners, size, CELL, me, pal],
  );

  const ghostOk = useMemo(
    () => !!ghost && isLegalMove(state, me, ghost.shape, ghost.at),
    [ghost, state, me],
  );

  // ---------- input ----------
  // Mouse: the preview follows the pointer (see webHover), so a click places
  // it. Touch: a tap on the preview places it, a tap elsewhere moves it
  // there, and a drag carries it lifted above the finger so the finger
  // doesn't hide it (a drag never places).
  const ghostAtPoint = (px: number, py: number): Coord | null =>
    ghost ? ghostTopLeft(ghost.shape, px, py, CELL) : null;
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
    const { locationX: x, locationY: y } = e.nativeEvent;
    const touch = isTouch(e);
    press.current = {
      touch,
      x,
      y,
      onGhost:
        !touch ||
        ghostCovers(
          ghost.shape,
          ghost.at,
          Math.floor(x / CELL),
          Math.floor(y / CELL),
        ),
      dragging: false,
    };
  };
  const onMove = (e: GestureResponderEvent) => {
    const p = press.current;
    if (!ghost || !p) return;
    const { locationX: px, locationY: py } = e.nativeEvent;
    if (!p.dragging && Math.hypot(px - p.x, py - p.y) < CELL * 0.6) return;
    p.dragging = true;
    const at = ghostAtPoint(
      px,
      p.touch ? py - dragLift(ghost.shape, CELL) : py,
    );
    if (at) onGhostMove?.(at);
  };
  const onRelease = (e: GestureResponderEvent) => {
    const p = press.current;
    press.current = null;
    if (!ghost || !p || p.dragging) return;
    const { locationX: px, locationY: py } = e.nativeEvent;
    const point = { x: px / CELL, y: py / CELL };
    if (p.onGhost) {
      onGhostConfirm?.(point);
      return;
    }
    if (onSpot?.(point)) return;
    const at = ghostAtPoint(px, py);
    if (at) onGhostMove?.(at);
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

  const outer = size + rim * 2;
  const radius = Math.max(6, rim * 0.7);
  return (
    <Animated.View
      style={[
        styles.board,
        {
          height: outer + RIM_DEPTH,
          transform: [{ translateY: nudge }],
          width: outer,
        },
      ]}
    >
      <View
        style={[
          styles.rimSide,
          {
            backgroundColor: pal.boardRimSide,
            borderRadius: radius,
            height: outer,
          },
        ]}
      />
      <View
        style={[
          styles.rim,
          {
            backgroundColor: pal.boardRimFace,
            borderRadius: radius,
            borderTopColor: pal.boardRimLit,
            height: outer,
          },
        ]}
      />
      <View
        style={[
          styles.cells,
          { height: size, left: rim, top: rim, width: size },
        ]}
      >
        {empty}
        {state.players
          .filter((p) => !p.hasPlayed)
          .map((p) => {
            const c = PLAYER_CORNERS[p.id];
            return (
              <View
                key={`corner-${p.id}`}
                style={[styles.corner, { left: c.x * CELL, top: c.y * CELL }]}
              >
                <Svg width={CELL} height={CELL}>
                  <PieceTiles
                    cells={ONE}
                    cell={CELL}
                    player={p.id}
                    opacity={0.5}
                  />
                </Svg>
              </View>
            );
          })}
        {moves.map((move, i) => (
          <PieceShadow
            key={`s-${matchId}-${i}`}
            move={move}
            cell={CELL}
            boardPx={size}
            flight={flights.get(i)}
          />
        ))}
        {moves.map((move, i) => (
          <PieceView
            key={`p-${matchId}-${i}`}
            move={move}
            edges={edges[i]}
            cell={CELL}
            boardPx={size}
            flight={flights.get(i)}
            dim={!!winners && !winners.includes(move.player)}
          />
        ))}
        {party && !!winners && (
          <WinWave
            key={`win-${matchId}`}
            moves={moves.filter((m) => winners.includes(m.player))}
            cell={CELL}
          />
        )}
        {marks}
        {isDown && !!joins.length && (
          <Sparks key={history.length} at={joins} cell={CELL} />
        )}
        {ghost && (
          <Ghost
            shape={ghost.shape}
            at={ghost.at}
            player={me}
            ok={ghostOk}
            cell={CELL}
          />
        )}
        <View
          onStartShouldSetResponder={() => true}
          onResponderGrant={onGrant}
          onResponderMove={onMove}
          onResponderRelease={onRelease}
          {...webHover}
          testID="board-input"
          style={[
            styles.capture,
            { height: size, width: size },
            // Web: with a piece in hand a swipe moves it, not the page.
            Platform.OS === 'web' && !!ghost && NO_PAN,
          ]}
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  board: { position: 'relative' },
  capture: {
    backgroundColor: TRANSPARENT,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  cells: { position: 'absolute' },
  corner: { pointerEvents: 'none', position: 'absolute' },
  layer: { left: 0, pointerEvents: 'none', position: 'absolute', top: 0 },
  rim: {
    borderTopWidth: 2,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  rimSide: {
    boxShadow: '0 16px 34px rgba(0,0,0,0.55)',
    left: 0,
    position: 'absolute',
    right: 0,
    top: RIM_DEPTH,
  },
});

// Re-renders only when its props or the game state change.
export const Board = React.memo(BoardBase);
