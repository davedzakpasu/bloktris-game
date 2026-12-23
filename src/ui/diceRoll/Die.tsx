import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { DIE_LIT, DIE_SHADED, PIP_COLOR, PURE_BLACK } from '../colors';
import {
  addScaled,
  cross,
  dot,
  FACE_NORMALS,
  rotate,
  type DieFrame,
  type Vec3,
} from './dicePhysics';

// Camera: nearly overhead, as the board is seen from straight above; the tilt
// shows a little of the dice's front, so that they read as cubes.
const DISTANCE = 13;
const TILT = (76 * Math.PI) / 180;
const TOWARDS_CAMERA: Vec3 = [0, Math.sin(TILT), Math.cos(TILT)];
const CAMERA_UP: Vec3 = [0, Math.cos(TILT), -Math.sin(TILT)];
const CAMERA: Vec3 = TOWARDS_CAMERA.map((c) => c * DISTANCE) as Vec3;
/** Half the size of a die's drawing, in edges: room for one high up. */
const HALF_BOX = 1.2;

// Light from the back left, so shadows fall towards the viewer.
const LIGHT: Vec3 = [-0.42, 0.86, -0.29];

const ROUNDING = 0.13; // radius of the die's edges
const PLATE = 0.45; // half-width of the flat part of a face
const PLATE_CORNER = 0.15;
const PIP_R = 0.092;
const PIP_AT = 0.25;
const EDGE_ON = 0.14;

/** Pips per face, in units of PIP_AT from its centre. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
};

type Pt = [number, number];

const circle = (cx: number, cy: number, r: number, steps: number): Pt[] =>
  Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

const PLATE_OUTLINE: Pt[] = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
].flatMap(([sx, sy], corner) =>
  [0, 1, 2, 3].map((i): Pt => {
    const a = ((corner + i / 3) * Math.PI) / 2;
    const c = PLATE - PLATE_CORNER;
    return [
      sx * c + PLATE_CORNER * Math.cos(a),
      sy * c + PLATE_CORNER * Math.sin(a),
    ];
  }),
);
const CORE = 0.5 - ROUNDING;
const CORE_OUTLINE: Pt[] = [
  [CORE, CORE],
  [-CORE, CORE],
  [-CORE, -CORE],
  [CORE, -CORE],
];

const FACES = Object.entries(FACE_NORMALS).map(([face, n]) => {
  // Two in-plane axes for drawing the face's outline and pips.
  const u: Vec3 = [n[1], n[2], n[0]];
  return {
    n,
    u,
    v: cross(n, u),
    pips: PIPS[Number(face)].map(([x, y]) =>
      circle(x * PIP_AT, y * PIP_AT, PIP_R, 14),
    ),
  };
});

/** How much bigger things nearer the camera look; 1 mid-board. */
const scaleAt = (p: Vec3) => DISTANCE / (DISTANCE - dot(p, TOWARDS_CAMERA));

/** Where a point is seen, from the middle of the board, in die edges. */
export const project = (p: Vec3): Pt => {
  const k = scaleAt(p);
  return [p[0] * k, -dot(p, CAMERA_UP) * k];
};

const toPath = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;

/** A face's colour for how directly it faces the light. */
const shade = (n: Vec3, boost = 0) => {
  const lit = Math.min(1, Math.max(0, dot(n, LIGHT)) + boost);
  const rgb = DIE_SHADED.map((c, i) => Math.round(c + (DIE_LIT[i] - c) * lit));
  return `rgb(${rgb.join(',')})`;
};

type Props = {
  frame: DieFrame;
  /** The die's edge, in px. */
  edge: number;
  opacity?: number;
};

/**
 * One pose of a die, drawn in perspective around the middle of the board (its
 * parent's top-left corner is that middle). Plain SVG, because React Native
 * has no real 3D transforms on Android and iOS; each die has a small drawing
 * of its own, so a throw never redraws the board.
 */
export const Die = React.memo(function Die({
  frame: { pos, rot },
  edge,
  opacity = 1,
}: Props) {
  const [cx, cy] = project(pos);
  const half = HALF_BOX * edge;

  const faces = FACES.flatMap(({ n, u, v, pips }) => {
    const normal = rotate(rot, n);
    const centre = addScaled(pos, normal, 0.5);
    const view = addScaled(CAMERA, centre, -1);
    const facing = dot(normal, view) / Math.hypot(...view);
    if (facing <= 0) return []; // far side
    const ru = rotate(rot, u);
    const rv = rotate(rot, v);
    const onFace = (pts: Pt[], out: number) =>
      toPath(
        pts.map(([a, b]) => {
          const [x, y] = project(
            addScaled(addScaled(addScaled(pos, normal, out), ru, a), rv, b),
          );
          return [(x - cx) * edge + half, (y - cy) * edge + half];
        }),
      );
    return {
      key: n.join(),
      fill: shade(normal),
      side: shade(normal, 0.18),
      core: onFace(CORE_OUTLINE, CORE),
      // Nearly edge on, the flat part would only be a ragged line.
      plate: facing > EDGE_ON ? onFace(PLATE_OUTLINE, 0.5) : '',
      pips: facing > EDGE_ON ? pips.map((p) => onFace(p, 0.5)).join('') : '',
    };
  });

  return (
    <View
      style={[
        styles.at,
        {
          opacity,
          transform: [
            { translateX: cx * edge - half },
            { translateY: cy * edge - half },
          ],
        },
      ]}
    >
      <Svg width={half * 2} height={half * 2}>
        {/* The rounded body first, then the flat faces on top of it. */}
        {faces.map((f) => (
          <Path
            key={`core${f.key}`}
            d={f.core}
            fill={f.side}
            stroke={f.side}
            strokeWidth={ROUNDING * 2 * scaleAt(pos) * edge}
            strokeLinejoin="round"
          />
        ))}
        {faces.map((f) => (
          <G key={f.key}>
            <Path d={f.plate} fill={f.fill} />
            <Path d={f.pips} fill={PIP_COLOR} />
          </G>
        ))}
      </Svg>
    </View>
  );
});

/** Its shadow: it slides away from the die and softens as the die rises. */
export const DieShadow = React.memo(function DieShadow({
  frame: { pos },
  edge,
  opacity = 1,
}: Props) {
  const height = Math.max(0, pos[1] - 0.5);
  const drop = pos[1] / LIGHT[1];
  const ground: Vec3 = [
    pos[0] - LIGHT[0] * drop * 0.8,
    0,
    pos[2] - LIGHT[2] * drop * 0.8,
  ];
  const [x, y] = project(ground);
  return (
    <View
      style={[
        styles.at,
        {
          opacity: opacity / (1 + height * 0.7),
          transform: [
            { translateX: (x - 1) * edge },
            { translateY: (y - 1) * edge },
            { scale: (0.95 + height * 0.25) * scaleAt(ground) },
          ],
        },
      ]}
    >
      <ShadowBlot size={edge * 2} />
    </View>
  );
});

const ShadowBlot = React.memo(function ShadowBlot({ size }: { size: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="dieShadow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={PURE_BLACK} stopOpacity={0.85} />
          <Stop offset="0.5" stopColor={PURE_BLACK} stopOpacity={0.6} />
          <Stop offset="1" stopColor={PURE_BLACK} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={size} height={size} fill="url(#dieShadow)" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  at: { left: 0, position: 'absolute', top: 0 },
});
