import React from 'react';
import Svg, {
  Defs,
  Ellipse,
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
import { usePalette } from '../theme';

/** Size of the drawing; the tray around it should match. */
export const TRAY_W = 288;
export const TRAY_H = 212;

// Camera: above and in front of the tray, so the top face is the clearest.
const EDGE = 60; // the die's edge in px when resting mid-tray
const DISTANCE = 9;
const TILT = (56 * Math.PI) / 180;
const FLOOR_Y = 142; // where the middle of the table sits in the drawing
const TOWARDS_CAMERA: Vec3 = [0, Math.sin(TILT), Math.cos(TILT)];
const CAMERA_UP: Vec3 = [0, Math.cos(TILT), -Math.sin(TILT)];
const CAMERA: Vec3 = TOWARDS_CAMERA.map((c) => c * DISTANCE) as Vec3;

// Light from the back left, so shadows fall towards the viewer.
const LIGHT: Vec3 = [-0.42, 0.86, -0.29];

const ROUNDING = 0.13; // radius of the die's edges
const PLATE = 0.45; // half-width of the flat part of a face
const PLATE_CORNER = 0.15;
const PIP_R = 0.092;
const PIP_AT = 0.25;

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

/** Pixels per unit at a point: things nearer the camera look bigger. */
const scaleAt = (p: Vec3) =>
  (EDGE * DISTANCE) / (DISTANCE - dot(p, TOWARDS_CAMERA));

const project = (p: Vec3): Pt => {
  const k = scaleAt(p);
  return [TRAY_W / 2 + p[0] * k, FLOOR_Y - dot(p, CAMERA_UP) * k];
};

const toPath = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

/** A face's colour for how directly it faces the light. */
const shade = (n: Vec3, boost = 0) => {
  const lit = Math.min(1, Math.max(0, dot(n, LIGHT)) + boost);
  const rgb = DIE_SHADED.map((c, i) => Math.round(c + (DIE_LIT[i] - c) * lit));
  return `rgb(${rgb.join(',')})`;
};

/**
 * One pose of the die on its felt, drawn in perspective with its shadow. Plain SVG,
 * because React Native has no real 3D transforms on Android and iOS.
 */
export const RollingDie: React.FC<{ frame: DieFrame }> = ({ frame }) => {
  const pal = usePalette();
  const { pos, rot } = frame;

  const faces = FACES.flatMap(({ n, u, v, pips }) => {
    const normal = rotate(rot, n);
    const centre = addScaled(pos, normal, 0.5);
    if (dot(normal, addScaled(CAMERA, centre, -1)) <= 0) return []; // far side
    const ru = rotate(rot, u);
    const rv = rotate(rot, v);
    const onFace = (pts: Pt[], out: number) =>
      toPath(
        pts.map(([a, b]) =>
          project(
            addScaled(addScaled(addScaled(pos, normal, out), ru, a), rv, b),
          ),
        ),
      );
    return {
      key: n.join(),
      fill: shade(normal),
      edge: shade(normal, 0.18),
      core: onFace(CORE_OUTLINE, CORE),
      plate: onFace(PLATE_OUTLINE, 0.5),
      pips: pips.map((p) => onFace(p, 0.5)).join(''),
    };
  });

  // The shadow slides away from the die and softens as it rises.
  const height = Math.max(0, pos[1] - 0.5);
  const drop = pos[1] / LIGHT[1];
  const ground: Vec3 = [
    pos[0] - LIGHT[0] * drop * 0.8,
    0,
    pos[2] - LIGHT[2] * drop * 0.8,
  ];
  const [sx, sy] = project(ground);
  const radius = (0.95 + height * 0.25) * scaleAt(ground);

  return (
    <Svg width={TRAY_W} height={TRAY_H}>
      <Defs>
        <RadialGradient id="dieFelt" cx="45%" cy="55%" r="70%">
          <Stop offset="0" stopColor={pal.felt} />
          <Stop offset="1" stopColor={pal.feltEdge} />
        </RadialGradient>
        <RadialGradient id="dieShadow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={PURE_BLACK} stopOpacity={0.85} />
          <Stop offset="0.5" stopColor={PURE_BLACK} stopOpacity={0.6} />
          <Stop offset="1" stopColor={PURE_BLACK} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={TRAY_W} height={TRAY_H} fill="url(#dieFelt)" />
      <Ellipse
        cx={sx}
        cy={sy}
        rx={radius}
        ry={radius * TOWARDS_CAMERA[1]}
        fill="url(#dieShadow)"
        opacity={1 / (1 + height * 0.7)}
      />
      {/* The rounded body first, then the flat faces on top of it. */}
      {faces.map((f) => (
        <Path
          key={`core${f.key}`}
          d={f.core}
          fill={f.edge}
          stroke={f.edge}
          strokeWidth={ROUNDING * 2 * scaleAt(pos)}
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
  );
};
