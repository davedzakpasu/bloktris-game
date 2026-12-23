import type { Shape } from '../types';

/**
 * Tiles seen from above, as one SVG path per layer for a whole piece: on
 * phones every node costs. They match the thick tiles of the home screen,
 * with the light at the top left.
 */
type Cells = readonly { x: number; y: number }[];

export const cellsOf = (shape: Shape): { x: number; y: number }[] =>
  shape.flatMap((row, y) => row.flatMap((v, x) => (v ? [{ x, y }] : [])));

/** How far a tile's edge shows under it, in cells. */
export const SIDE = 0.13;
const GAP = 0.02;

const n = (v: number) => Math.round(v * 100) / 100;

/** Rounded squares, optionally moved by (dx, dy) cells. */
export function squares(cells: Cells, c: number, dx = 0, dy = 0) {
  const r = c * 0.09;
  const w = c * (1 - 2 * GAP) - 2 * r;
  return cells
    .map(({ x, y }) => {
      const left = (x + dx + GAP) * c;
      const top = (y + dy + GAP) * c;
      return (
        `M${n(left + r)} ${n(top)}h${n(w)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}` +
        `v${n(w)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}h${n(-w)}` +
        `a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}v${n(-w)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}Z`
      );
    })
    .join('');
}

/** The lit (top, left) or shaded (bottom, right) edges of the faces. */
export function bevels(cells: Cells, c: number, lit: boolean) {
  const b = Math.max(1, c * 0.11);
  const long = c * 0.92;
  const k = lit ? 1 : -1;
  return cells
    .map(({ x, y }) => {
      const px = (x + (lit ? 0.04 : 0.96)) * c;
      const py = (y + (lit ? 0.04 : 0.96)) * c;
      return (
        `M${n(px)} ${n(py)}h${n(k * long)}l${n(-k * b)} ${n(k * b)}` +
        `h${n(-k * (long - 2 * b))}v${n(k * (long - 2 * b))}l${n(-k * b)} ${n(k * b)}Z`
      );
    })
    .join('');
}

/** Each player's mark: ● ▲ ✕ ◆. The ✕ is a line, the others are filled. */
export function symbols(cells: Cells, c: number, player: number) {
  const u = c / 10;
  return cells
    .map(({ x, y }) => {
      const cx = (x + 0.5) * c;
      const cy = (y + 0.5) * c;
      switch (player) {
        case 0:
          return `M${n(cx - 2 * u)} ${n(cy)}a${n(2 * u)} ${n(2 * u)} 0 1 0 ${n(4 * u)} 0a${n(2 * u)} ${n(2 * u)} 0 1 0 ${n(-4 * u)} 0Z`;
        case 1:
          return `M${n(cx)} ${n(cy - 2.3 * u)}l${n(2.2 * u)} ${n(3.9 * u)}h${n(-4.4 * u)}Z`;
        case 2:
          return `M${n(cx - 1.7 * u)} ${n(cy - 1.7 * u)}l${n(3.4 * u)} ${n(3.4 * u)}m0 ${n(-3.4 * u)}l${n(-3.4 * u)} ${n(3.4 * u)}`;
        default:
          return `M${n(cx)} ${n(cy - 2.4 * u)}l${n(2.4 * u)} ${n(2.4 * u)}l${n(-2.4 * u)} ${n(2.4 * u)}l${n(-2.4 * u)} ${n(-2.4 * u)}Z`;
      }
    })
    .join('');
}

/** The line around a piece. */
export function outline(cells: Cells, c: number) {
  const own = new Set(cells.map(({ x, y }) => `${x},${y}`));
  return cells
    .map(({ x, y }) => {
      const px = n(x * c);
      const py = n(y * c);
      const far = n((x + 1) * c);
      const low = n((y + 1) * c);
      return (
        (own.has(`${x},${y - 1}`) ? '' : `M${px} ${py}H${far}`) +
        (own.has(`${x},${y + 1}`) ? '' : `M${px} ${low}H${far}`) +
        (own.has(`${x - 1},${y}`) ? '' : `M${px} ${py}V${low}`) +
        (own.has(`${x + 1},${y}`) ? '' : `M${far} ${py}V${low}`)
      );
    })
    .join('');
}
