import { BOARD_SIZE } from '../constants';
import type { Placement } from '../placements';
import type { Coord, Shape } from '../types';

/** Moves `at` so that `shape` placed there stays inside the board. */
export function clampToBoard(shape: Shape, at: { x: number; y: number }) {
  return {
    x: Math.max(0, Math.min(BOARD_SIZE - shape[0].length, at.x)),
    y: Math.max(0, Math.min(BOARD_SIZE - shape.length, at.y)),
  };
}

type Spot = { shape: Shape; at: Coord };

const sameShape = (a: Shape, b: Shape) =>
  a.length === b.length && a.every((row, y) => row.join() === b[y].join());

const middle = ({ shape, at }: Spot) => ({
  x: at.x + shape[0].length / 2,
  y: at.y + shape.length / 2,
});

/** The spot whose middle is nearest to `point`, within `reach` cells. */
export function nearest<T extends Spot>(
  spots: T[],
  point: Coord,
  reach = Infinity,
): T | null {
  let best: T | null = null;
  let bestDistance = reach;
  for (const spot of spots) {
    const m = middle(spot);
    const d = Math.hypot(m.x - point.x, m.y - point.y);
    if (d < bestDistance) {
      best = spot;
      bestDistance = d;
    }
  }
  return best;
}

export const spotCovers = ({ shape, at }: Spot, cell: Coord) =>
  ghostCovers(shape, at, cell.x, cell.y);

/** Lying as `shape` does. */
export const turnedAs = <T extends Spot>(spots: T[], shape: Shape) =>
  spots.filter((s) => sameShape(s.shape, shape));

/** Where a piece first appears: near the middle, turned only if it must be. */
export function firstSpot(fits: Placement[], shape: Shape): Spot {
  const centre = { x: BOARD_SIZE / 2, y: BOARD_SIZE / 2 };
  return (
    nearest(turnedAs(fits, shape), centre) ??
    nearest(fits, centre) ?? { shape, at: centred(shape, centre) }
  );
}

/**
 * Where the held piece goes when it is turned to `shape`: it keeps the corner
 * it is on if it can, else it takes the nearest fit. If it fits nowhere that
 * way round, it turns on the spot.
 */
export function turnSpot(
  held: Spot,
  shape: Shape,
  fits: Placement[],
  corners: Coord[],
): Spot {
  const point = middle(held);
  const own = corners.filter((c) => spotCovers(held, c));
  const turned = turnedAs(fits, shape);
  return (
    nearest(
      turned.filter((f) => own.some((c) => spotCovers(f, c))),
      point,
    ) ??
    nearest(turned, point) ?? { shape, at: centred(shape, point) }
  );
}

/** The held piece on the corner tapped, turned if it only fits another way. */
export function cornerSpot(
  held: Spot,
  point: Coord,
  fits: Placement[],
  corners: Coord[],
): Spot | null {
  const tapped = corners.filter(
    (c) => Math.hypot(c.x + 0.5 - point.x, c.y + 0.5 - point.y) < 1.1,
  );
  const there = fits.filter((f) => tapped.some((c) => spotCovers(f, c)));
  return nearest(turnedAs(there, held.shape), point) ?? nearest(there, point);
}

const centred = (shape: Shape, point: Coord) =>
  clampToBoard(shape, {
    x: Math.round(point.x - shape[0].length / 2),
    y: Math.round(point.y - shape.length / 2),
  });

/**
 * Top-left cell for a preview of `shape` centred on the point (px, py), in
 * pixels from the board's top-left, kept on the board.
 */
export function ghostTopLeft(
  shape: Shape,
  px: number,
  py: number,
  cell: number,
): { x: number; y: number } {
  return clampToBoard(shape, {
    x: Math.floor(px / cell) - Math.floor((shape[0].length - 1) / 2),
    y: Math.floor(py / cell) - Math.floor((shape.length - 1) / 2),
  });
}

/**
 * How far (px) a dragged preview sits above the finger, so the finger
 * doesn't hide it: its bottom edge ends about one cell above the touch.
 */
export function dragLift(shape: Shape, cell: number) {
  return (shape.length / 2 + 1) * cell;
}

/** Is board cell (cx, cy) one of the preview's filled squares? */
export function ghostCovers(
  shape: Shape,
  at: { x: number; y: number },
  cx: number,
  cy: number,
) {
  return !!shape[cy - at.y]?.[cx - at.x];
}
