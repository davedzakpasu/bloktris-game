import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { BOARD_SIZE } from '../../../constants';
import type { GameState, PlacedPiece } from '../../../types';
import { PURE_BLACK, PURE_WHITE } from '../../colors';
import { usePalette } from '../../theme';
import {
  Camera,
  mixCamera,
  overBoard,
  Projector,
  projector,
  Size,
} from './camera';
import { CameraMove } from './CameraMove';
import { lastJoins, newDemo, playDemoMove } from './demoMatch';
import {
  boardShapes,
  Box,
  boxAround,
  ease,
  flightPose,
  pieceBox,
  pieceShapes,
  resting,
  Shape,
  TILE_H,
} from './geometry';

/** Pieces already on the board when it starts playing by itself. */
const OPENING_MOVES = 16;
/** Pieces shown when it may not move (reduced motion). */
const STILL_MOVES = 28;
const FLIGHT_MS = 1500;
const OPENING_FLIGHT_MS = 650;
const OPENING_STAGGER_MS = 110;
const PAUSE_MS = 800;
const SPARK_MS = 800;
/** How long an ended match stays before the next one. */
const REST_MS = 3000;
/** How long the camera takes between the menu and the match. */
export const CAMERA_MS = 1000;
const CLEAR_MS = 520;
/** Phones move finished drawings instead of drawing every frame. */
const MOVES_PICTURES = Platform.OS !== 'web';

type Props = Size & {
  /** The camera while the menu is up. */
  menuCamera: Camera;
  /** The saved match to show; without one, the board plays by itself. */
  match: PlacedPiece[] | null;
  /** 'clear' lifts the pieces off (new game), 'dive' keeps them (resume). */
  leaving: 'clear' | 'dive' | null;
  /** Start over the board and swing back to the menu, after a match. */
  returning: boolean;
  /** The self-playing board holds still. */
  paused: boolean;
  reduceMotion: boolean;
  /** Before the first piece, while the logo comes together. */
  delay: number;
};

/** Calls `step` with 0..1 over `ms` on animation frames; returns a stop. */
function animate(
  ms: number,
  step: (t: number) => void,
  done?: () => void,
): () => void {
  let start: number | null = null;
  let id = requestAnimationFrame(function tick() {
    const now = performance.now();
    start ??= now;
    const t = Math.min(1, (now - start) / ms);
    step(t);
    if (t < 1) id = requestAnimationFrame(tick);
    else done?.();
  });
  return () => cancelAnimationFrame(id);
}

/**
 * The home screen's backdrop: the board on its table, seen from an angle.
 * It shows the match Resume would open, or plays one by itself. Decorative:
 * hidden from screen readers and never takes touches.
 */
export const BoardScene: React.FC<Props> = ({
  width,
  height,
  menuCamera,
  match,
  leaving,
  returning,
  paused,
  reduceMotion,
  delay,
}) => {
  const comesBack = returning && !reduceMotion;
  // 0: at the menu, 1: over the board.
  const [dive, setDive] = useState(comesBack ? 1 : 0);
  // Pieces rising off the board, 0..1.
  const [clear, setClear] = useState(0);
  const diveRef = useRef(dive);
  useEffect(() => {
    const from = diveRef.current;
    const to = leaving ? 1 : 0;
    if (from === to) return;
    if (reduceMotion || MOVES_PICTURES) return;
    return animate(CAMERA_MS, (t) => {
      diveRef.current = from + (to - from) * ease(t);
      setDive(diveRef.current);
    });
  }, [leaving, reduceMotion]);
  useEffect(() => {
    if (leaving !== 'clear' || reduceMotion || MOVES_PICTURES) return;
    return animate(CLEAR_MS, setClear);
  }, [leaving, reduceMotion]);

  // The same moves on phones, by the native driver.
  const [pictured, setPictured] = useState(MOVES_PICTURES && comesBack);
  const progress = useRef(new Animated.Value(comesBack ? 1 : 0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!MOVES_PICTURES || reduceMotion || !(leaving || comesBack)) return;
    setPictured(true);
    const move = Animated.parallel([
      Animated.timing(progress, {
        toValue: leaving ? 1 : 0,
        duration: CAMERA_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(lift, {
        toValue: leaving === 'clear' ? 1 : 0,
        duration: CLEAR_MS,
        useNativeDriver: true,
      }),
    ]);
    move.start(({ finished }) => {
      if (finished && !leaving) setPictured(false);
    });
    return () => move.stop();
  }, [leaving, comesBack, reduceMotion, progress, lift]);

  const above = useMemo(() => overBoard({ width, height }), [width, height]);
  const project = useMemo(
    () =>
      projector(
        MOVES_PICTURES ? menuCamera : mixCamera(menuCamera, above, dive),
      ),
    [menuCamera, above, dive],
  );

  const pieces = (
    <Pieces
      project={project}
      match={match}
      clear={clear}
      frozen={paused || leaving !== null}
      reduceMotion={reduceMotion}
      delay={delay}
    />
  );

  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.root]}
    >
      <Table width={width} height={height} />
      {MOVES_PICTURES ? (
        <>
          <CameraMove
            width={width}
            height={height}
            drawn={menuCamera}
            from={menuCamera}
            to={above}
            progress={progress}
            opacity={progress.interpolate({
              inputRange: [0, 0.5, 0.72, 1],
              outputRange: [1, 1, 0, 0],
            })}
          >
            <Board project={project} />
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: lift.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                  transform: [
                    {
                      translateY: lift.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -height * 0.15],
                      }),
                    },
                  ],
                },
              ]}
            >
              {pieces}
            </Animated.View>
          </CameraMove>
          {pictured && (
            <CameraMove
              width={width}
              height={height}
              drawn={above}
              from={menuCamera}
              to={above}
              progress={progress}
              opacity={progress.interpolate({
                inputRange: [0, 0.35, 0.7, 1],
                outputRange: [0, 0, 1, 1],
              })}
            >
              <FromAbove
                camera={above}
                match={leaving === 'clear' ? null : match}
              />
            </CameraMove>
          )}
        </>
      ) : (
        <>
          <Board project={project} />
          {pieces}
        </>
      )}
    </View>
  );
};

const N = BOARD_SIZE;

/** The empty board. */
const Board = React.memo(function Board({ project }: { project: Projector }) {
  const pal = usePalette();
  const shapes = useMemo(
    () =>
      boardShapes(project, {
        shadow: PURE_BLACK,
        rim: pal.boardRim,
        line: pal.boardLine,
        cell: pal.boardCell,
      }),
    [project, pal],
  );
  // With its shadow all round.
  const box = boxAround(project, [-4, N + 5], [-4, N + 5], [-1.1, 0]);
  return <Shapes box={box} shapes={shapes} />;
});

/** The board as the match shows it, where the camera ends. */
const FromAbove = React.memo(function FromAbove({
  camera,
  match,
}: {
  camera: Camera;
  match: PlacedPiece[] | null;
}) {
  const pal = usePalette();
  const project = projector(camera);
  return (
    <>
      <Board project={project} />
      {!!match && (
        <Shapes
          box={boxAround(project, [0, N + 1], [0, N + 1], [0, 1])}
          shapes={pieceShapes(
            match.map(resting),
            project,
            pal.player.map((p) => p.fill),
            PURE_BLACK,
          )}
        />
      )}
    </>
  );
});

/** The felt: lit from above the board, dark at the edges. */
const Table = React.memo(function Table({ width, height }: Size) {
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

const Shapes = React.memo(function Shapes({
  box,
  shapes,
  opacity = 1,
}: {
  box: Box;
  shapes: Shape[];
  opacity?: number;
}) {
  return (
    <Drawing box={box} opacity={opacity}>
      <ShapePaths shapes={shapes} />
    </Drawing>
  );
});

/**
 * An <Svg> over just part of the scene, still in the scene's coordinates:
 * its size is what a phone pays for on every change.
 */
const Drawing: React.FC<{
  box: Box;
  opacity?: number;
  children: React.ReactNode;
}> = ({ box, opacity = 1, children }) => (
  <Svg
    width={box.width}
    height={box.height}
    viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
    style={[styles.drawing, { left: box.x, top: box.y, opacity }]}
  >
    {children}
  </Svg>
);

const ShapePaths: React.FC<{ shapes: Shape[] }> = ({ shapes }) => (
  <>
    {shapes.map((s) => (
      <Path key={s.key} d={s.d} fill={s.fill} fillOpacity={s.opacity ?? 1} />
    ))}
  </>
);

type PiecesProps = {
  project: Projector;
  match: PlacedPiece[] | null;
  clear: number;
  frozen: boolean;
  reduceMotion: boolean;
  delay: number;
};

type Flight = {
  move: PlacedPiece;
  start: number;
  ms: number;
  /** Corner contacts to light up when it lands. */
  joins: [number, number][];
};

const Pieces: React.FC<PiecesProps> = ({
  project,
  match,
  clear,
  frozen,
  reduceMotion,
  delay,
}) => {
  const pal = usePalette();
  const colors = useMemo(() => pal.player.map((p) => p.fill), [pal]);
  const [landed, setLanded] = useState<PlacedPiece[]>(() => {
    if (match) return match;
    if (!reduceMotion) return [];
    let demo = newDemo();
    for (let i = 0; i < STILL_MOVES; i++) demo = playDemoMove(demo);
    return demo.history;
  });

  // The pieces in the air. They live in a ref, and a frame counter redraws.
  const flights = useRef<Flight[]>([]);
  const sparks = useRef<{ x: number; y: number; start: number }[]>([]);
  const [now, setNow] = useState(0);
  const frame = useRef<number | null>(null);
  const onIdle = useRef<(() => void) | null>(null);

  const run = useCallback(() => {
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(function tick() {
      const time = performance.now();
      const done = flights.current.filter((f) => time >= f.start + f.ms);
      if (done.length) {
        flights.current = flights.current.filter((f) => !done.includes(f));
        done.forEach((f) =>
          f.joins.forEach(([x, y]) =>
            sparks.current.push({ x, y, start: time }),
          ),
        );
        setLanded((l) => [...l, ...done.map((f) => f.move)]);
      }
      sparks.current = sparks.current.filter((s) => time < s.start + SPARK_MS);
      setNow(time);
      if (flights.current.length || sparks.current.length) {
        frame.current = requestAnimationFrame(tick);
      } else {
        frame.current = null;
        onIdle.current?.();
      }
    });
  }, []);

  // The match it plays by itself: one move after another, then a new one.
  const demo = useRef<GameState | null>(null);
  const [turn, setTurn] = useState(0);
  const restTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selfPlaying = !match && !reduceMotion;
  useEffect(() => {
    if (!selfPlaying || frozen) return;
    onIdle.current = () => setTurn((n) => n + 1);
    // Already in the air (just unpaused): the next turn comes when it lands.
    if (flights.current.length) return;
    const opening = !demo.current;
    const timer = setTimeout(
      () => {
        const add = (ms: number, wait: number, light: boolean) => {
          const before = demo.current ?? newDemo();
          const after = playDemoMove(before);
          demo.current = after;
          if (after === before) return false;
          flights.current.push({
            move: after.history[after.history.length - 1],
            start: performance.now() + wait,
            ms,
            joins: light ? lastJoins(after) : [],
          });
          return true;
        };
        if (opening) {
          for (let i = 0; i < OPENING_MOVES; i++) {
            add(OPENING_FLIGHT_MS, i * OPENING_STAGGER_MS, false);
          }
          run();
        } else if (add(FLIGHT_MS, 0, true)) {
          run();
        } else {
          // Nobody can move: leave the board up for a while, then start over.
          restTimer.current = setTimeout(() => {
            demo.current = null;
            setLanded([]);
            setTurn((n) => n + 1);
          }, REST_MS);
        }
      },
      opening ? delay : PAUSE_MS,
    );
    return () => clearTimeout(timer);
  }, [selfPlaying, frozen, turn, run, delay]);

  useEffect(
    () => () => {
      onIdle.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (restTimer.current !== null) clearTimeout(restTimer.current);
    },
    [],
  );

  const still = useMemo(
    () =>
      pieceShapes(
        landed.map((m, i) => ({
          ...resting(m),
          // The latest pieces leave first.
          z: 9 * Math.max(0, clear * 1.4 - (0.4 * i) / landed.length) ** 2,
        })),
        project,
        colors,
        PURE_BLACK,
      ),
    [landed, project, colors, clear],
  );

  const flying = flights.current
    .filter((f) => now >= f.start)
    .map((f) => ({
      flight: f,
      ...flightPose(f.move, Math.min(1, (now - f.start) / f.ms)),
    }));

  return (
    <>
      <Shapes
        box={boxAround(
          project,
          [0, N + 1 + 4 * clear],
          [0, N + 1 + 4 * clear],
          [0, 1 + 18 * clear * clear],
        )}
        shapes={still}
        opacity={1 - clear * clear}
      />
      {flying.map(({ flight, posed, opacity }) => (
        <Shapes
          key={`${flight.move.player}-${flight.move.pieceId}`}
          box={pieceBox(posed, project)}
          shapes={pieceShapes([posed], project, colors, PURE_BLACK)}
          opacity={opacity * (1 - clear)}
        />
      ))}
      {sparks.current.map((s) => {
        const t = Math.min(1, Math.max(0, (now - s.start) / SPARK_MS));
        const [cx, cy] = project(s.x, s.y, TILE_H);
        const [ex] = project(s.x + 1, s.y, TILE_H);
        const cell = Math.abs(ex - cx);
        const r = Math.ceil(cell + 3);
        return (
          <Drawing
            key={`${s.x}-${s.y}`}
            box={{
              x: Math.round(cx) - r,
              y: Math.round(cy) - r,
              width: 2 * r,
              height: 2 * r,
            }}
          >
            <Circle
              cx={cx}
              cy={cy}
              r={cell * (0.2 + 0.8 * t)}
              fill={PURE_WHITE}
              fillOpacity={0.5 * (1 - t) ** 2}
              stroke={PURE_WHITE}
              strokeWidth={2.5}
              strokeOpacity={1 - t}
            />
          </Drawing>
        );
      })}
    </>
  );
};

const styles = StyleSheet.create({
  drawing: { position: 'absolute' },
  root: {
    overflow: 'hidden',
    pointerEvents: 'none',
  },
});
