import { BOARD_SIZE } from '../constants';
import { isLegalMove } from '../rules';
import { GameState, PlayerId, Shape } from '../types';

export function centerCellFor(shape: Shape) {
  const h = shape.length;
  const w = shape[0].length;
  const x = Math.max(0, Math.floor((BOARD_SIZE - w) / 2));
  const y = Math.max(0, Math.floor((BOARD_SIZE - h) / 2));
  return { x, y };
}

/** Moves `at` so that `shape` placed there stays inside the board. */
export function clampToBoard(shape: Shape, at: { x: number; y: number }) {
  return {
    x: Math.max(0, Math.min(BOARD_SIZE - shape[0].length, at.x)),
    y: Math.max(0, Math.min(BOARD_SIZE - shape.length, at.y)),
  };
}

export function firstLegalNear(
  state: GameState,
  pid: PlayerId,
  shape: number[][],
  seedCell: { x: number; y: number },
) {
  const maxR = BOARD_SIZE; // small board; cheap spiral search
  for (let r = 0; r < maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const at = { x: seedCell.x + dx, y: seedCell.y + dy };
        if (isLegalMove(state, pid, shape, at)) return at;
      }
    }
  }
  return seedCell; // fallback
}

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
