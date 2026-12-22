import { BOARD_SIZE } from '../../../constants';
import type { Coord, PlacedPiece, PlayerId } from '../../../types';
import { PLAYER_CORNERS } from '../../../rules';
import type { Projector, Pt } from './camera';

/** Height of a tile, in cells. */
export const TILE_H = 0.42;
const GAP = 0.025; // between neighbouring tiles
const BEVEL = 0.1;
const RIM = 0.7; // board edge around the grid
const SLAB = 1.1; // thickness of the board

/** One filled path: everything of one colour in one layer of the drawing. */
export type Shape = { key: string; d: string; fill: string; opacity?: number };

/** A piece somewhere in the scene: on the board, or moving above it. */
export type Posed = {
  player: PlayerId;
  cells: Coord[];
  /** Height above the board and offset along it, in cells. */
  z: number;
  dx: number;
  dy: number;
  /** Turn around its own middle, in radians. */
  yaw: number;
};

/** A rectangle on screen, in whole px. */
export type Box = { x: number; y: number; width: number; height: number };

/** The screen box around part of the scene (ranges in cells). */
export function boxAround(
  project: Projector,
  x: [number, number],
  y: [number, number],
  z: [number, number],
): Box {
  const pts = x.flatMap((a) =>
    y.flatMap((b) => z.map((c) => project(a, b, c))),
  );
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const left = Math.floor(Math.min(...xs)) - 1;
  const top = Math.floor(Math.min(...ys)) - 1;
  return {
    x: left,
    y: top,
    width: Math.ceil(Math.max(...xs)) + 1 - left,
    height: Math.ceil(Math.max(...ys)) + 1 - top,
  };
}

/** The box a piece needs, with its shadow. */
export function pieceBox(p: Posed, project: Projector): Box {
  const xs = p.cells.map((c) => c.x);
  const ys = p.cells.map((c) => c.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs) + 1];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys) + 1];
  const mx = (x0 + x1) / 2 + p.dx;
  const my = (y0 + y1) / 2 + p.dy;
  const r = Math.hypot(x1 - x0, y1 - y0) / 2;
  const slide = shadowSlide(p.z);
  return boxAround(
    project,
    [mx - r, mx + r + slide],
    [my - r, my + r + slide],
    [0, p.z + TILE_H + 0.03],
  );
}

/** How far a shadow falls from under a tile at this height. */
const shadowSlide = (z: number) => 0.2 + z * 0.22;

export function cellsOf({ shape, at }: PlacedPiece): Coord[] {
  return shape.flatMap((row, y) =>
    row.flatMap((v, x) => (v ? [{ x: at.x + x, y: at.y + y }] : [])),
  );
}

export const resting = (p: PlacedPiece): Posed => ({
  player: p.player,
  cells: cellsOf(p),
  z: 0,
  dx: 0,
  dy: 0,
  yaw: 0,
});

/** `hex` darkened (k < 1) or mixed with white (k > 1). */
export function shade(hex: string, k: number): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mixed = c.map((v) =>
    Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)),
  );
  return `rgb(${mixed.join(',')})`;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const polygon = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`;

/** Twice the signed area on screen: positive when the face is towards us. */
const facing = (pts: Pt[]) =>
  pts.reduce((sum, [x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    return sum + x * ny - nx * y;
  }, 0);

const square = (a: number, b: number): Pt[] => [
  [a, a],
  [b, a],
  [b, b],
  [a, b],
];

// The sides of a square cell, in the order of its corners: far, right, near,
// left. The light comes from the far left.
const SIDES = [
  { x: 0, y: -1, light: 0.5 },
  { x: 1, y: 0, light: 0.4 },
  { x: 0, y: 1, light: 0.62 },
  { x: -1, y: 0, light: 0.74 },
];
const BEVELS = [1.4, 0.76, 0.68, 1.28];

const ngon = (n: number, r: number): Pt[] =>
  Array.from({ length: n }, (_, i) => [
    r * Math.cos((i * 2 * Math.PI) / n),
    r * Math.sin((i * 2 * Math.PI) / n),
  ]);
const CROSS_ARM = 0.05;
const CROSS_LEG = 0.19;
/** Each player's mark (see PlayerSymbol), as polygons around a tile's middle. */
const MARKS: Pt[][] = [
  ngon(10, 0.2),
  [
    [0, -0.23],
    [0.22, 0.16],
    [-0.22, 0.16],
  ],
  // A plus turned by 45°.
  (
    [
      [-CROSS_ARM, -CROSS_LEG - CROSS_ARM],
      [CROSS_ARM, -CROSS_LEG - CROSS_ARM],
      [CROSS_ARM, -CROSS_ARM],
      [CROSS_LEG + CROSS_ARM, -CROSS_ARM],
      [CROSS_LEG + CROSS_ARM, CROSS_ARM],
      [CROSS_ARM, CROSS_ARM],
      [CROSS_ARM, CROSS_LEG + CROSS_ARM],
      [-CROSS_ARM, CROSS_LEG + CROSS_ARM],
      [-CROSS_ARM, CROSS_ARM],
      [-CROSS_LEG - CROSS_ARM, CROSS_ARM],
      [-CROSS_LEG - CROSS_ARM, -CROSS_ARM],
      [-CROSS_ARM, -CROSS_ARM],
    ] as Pt[]
  ).map(([x, y]) => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2]),
  [
    [0, -0.24],
    [0.24, 0],
    [0, 0.24],
    [-0.24, 0],
  ],
];

/**
 * Pieces as a few dozen paths rather than one per face, so a full board stays
 * cheap to redraw. All tiles are equally tall, so painting every shadow, then
 * every side, then every top is right from any camera angle.
 */
export function pieceShapes(
  pieces: Posed[],
  project: Projector,
  colors: string[],
  shadowColor: string,
): Shape[] {
  // One slot per layer; within a layer, order doesn't matter.
  const layers: Map<string, { fill: string; d: string[]; opacity?: number }>[] =
    [new Map(), new Map(), new Map(), new Map(), new Map()];
  const add = (
    layer: number,
    key: string,
    pts: Pt[],
    fill: () => string,
    opacity?: number,
  ) => {
    const slot = layers[layer].get(key);
    if (slot) slot.d.push(polygon(pts));
    else layers[layer].set(key, { fill: fill(), d: [polygon(pts)], opacity });
  };

  for (const p of pieces) {
    const own = new Set(p.cells.map((c) => `${c.x},${c.y}`));
    const xs = p.cells.map((c) => c.x);
    const ys = p.cells.map((c) => c.y);
    const mx = (Math.min(...xs) + Math.max(...xs) + 1) / 2;
    const my = (Math.min(...ys) + Math.max(...ys) + 1) / 2;
    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    const place = (x: number, y: number, z: number, slide = 0) => {
      const ux = x - mx;
      const uy = y - my;
      return project(
        mx + ux * cos - uy * sin + p.dx + slide,
        my + ux * sin + uy * cos + p.dy + slide,
        z,
      );
    };
    const color = colors[p.player];
    const id = `${p.player}`;
    const slideBy = shadowSlide(p.z);

    for (const { x, y } of p.cells) {
      const at = (pts: Pt[], z: number, slide = 0) =>
        pts.map(([a, b]) => place(x + a, y + b, p.z + z, slide));
      const outer = square(GAP, 1 - GAP);
      const top = at(outer, TILE_H);
      const foot = at(outer, 0);
      const inner = at(square(BEVEL, 1 - BEVEL), TILE_H + 0.03);

      add(
        0,
        'shadow',
        square(0, 1).map(([a, b]) => place(x + a, y + b, 0, slideBy)),
        () => shadowColor,
        0.34,
      );
      SIDES.forEach((side, i) => {
        const j = (i + 1) % 4;
        if (!own.has(`${x + side.x},${y + side.y}`)) {
          const face = [top[j], top[i], foot[i], foot[j]];
          if (facing(face) > 0) {
            add(1, id + i, face, () => shade(color, side.light));
          }
        }
        add(3, id + i, [top[i], top[j], inner[j], inner[i]], () =>
          shade(color, BEVELS[i]),
        );
      });
      add(2, id, top, () => color);
      add(
        4,
        'marks',
        at(
          MARKS[p.player].map(([a, b]) => [a + 0.5, b + 0.5]),
          TILE_H + 0.03,
        ),
        () => shadowColor,
        0.36,
      );
    }
  }
  return layers.flatMap((layer, i) =>
    [...layer].map(([key, s]) => ({
      key: `${i}-${key}`,
      d: s.d.join(''),
      fill: s.fill,
      opacity: s.opacity,
    })),
  );
}

export type BoardColors = {
  shadow: string;
  /** The slab's rim, then its sides are shades of it. */
  rim: string;
  line: string;
  cell: string;
};

/** The empty board: a slab with a soft shadow, a rim and the grid. */
export function boardShapes(project: Projector, colors: BoardColors): Shape[] {
  const N = BOARD_SIZE;
  const flat = (a: number, b: number, z: number, slide = 0) =>
    square(a, b).map(([x, y]) => project(x + slide, y + slide, z));
  const top = flat(-RIM, N + RIM, 0);
  const foot = flat(-RIM, N + RIM, -SLAB);
  // Stacked faint layers stand in for a blur, which phones can't draw here.
  const shapes: Shape[] = Array.from({ length: 12 }, (_, i) => i * 0.22).map(
    (grow) => ({
      key: `shadow-${grow}`,
      d: polygon(flat(-RIM - grow, N + RIM + grow, -SLAB, 0.9)),
      fill: colors.shadow,
      opacity: 0.055,
    }),
  );
  SIDES.forEach((side, i) => {
    const j = (i + 1) % 4;
    const face = [top[j], top[i], foot[i], foot[j]];
    if (facing(face) > 0) {
      shapes.push({
        key: `side-${i}`,
        d: polygon(face),
        fill: shade(colors.rim, side.light + 0.1),
      });
    }
  });
  shapes.push({ key: 'rim', d: polygon(top), fill: colors.rim });
  shapes.push({
    key: 'cells',
    d: polygon(flat(0, N, 0)),
    fill: colors.cell,
  });
  const w = 0.04;
  const lines = Array.from({ length: N + 1 }, (_, i) => [
    polygon([
      project(i - w, 0, 0),
      project(i + w, 0, 0),
      project(i + w, N, 0),
      project(i - w, N, 0),
    ]),
    polygon([
      project(0, i - w, 0),
      project(N, i - w, 0),
      project(N, i + w, 0),
      project(0, i + w, 0),
    ]),
  ]);
  shapes.push({ key: 'lines', d: lines.flat().join(''), fill: colors.line });
  return shapes;
}

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
export const ease = easeInOut;

/**
 * A piece on its way in (t from 0 to 1): it slides in from outside its
 * player's corner, turns the right way round and drops into place.
 */
export function flightPose(
  move: PlacedPiece,
  t: number,
): { posed: Posed; opacity: number } {
  const rest = resting(move);
  const glide = easeInOut(Math.min(1, t / 0.72));
  const fall = t < 0.72 ? 0 : (t - 0.72) / 0.28;
  const turn = t < 0.3 ? 0 : easeInOut(Math.min(1, (t - 0.3) / 0.38));
  const corner = PLAYER_CORNERS[move.player];
  const w = move.shape[0].length;
  const h = move.shape.length;
  const from = (edge: number) => (edge ? BOARD_SIZE + 3 : -3);
  return {
    posed: {
      ...rest,
      dx: (from(corner.x) - move.at.x - w / 2) * (1 - glide),
      dy: (from(corner.y) - move.at.y - h / 2) * (1 - glide),
      yaw: (-Math.PI / 2) * (1 - turn),
      z:
        t < 0.72
          ? 1.2 + 2.2 * Math.sin((Math.min(1, t / 0.5) * Math.PI) / 2)
          : 3.4 * (1 - fall * fall),
    },
    opacity: Math.min(1, t * 6),
  };
}
