import { BOARD_SIZE } from './constants';
import { ALL_PIECE_IDS, ORIENTATIONS } from './pieces';
import { PLAYER_CORNERS } from './rules';
import type { GameState, PieceId, PlayerId, Shape } from './types';

/**
 * Every legal placement at once, for the bots and the hints. The answers match
 * `isLegalMove` (see the tests); this is quicker as it works on a flat board
 * with a border, and only looks where a piece can touch a corner.
 */
export type Placement = {
  pieceId: PieceId;
  shape: Shape;
  at: { x: number; y: number };
};

/** A flat copy of the board, one cell wider on each side. */
export type Grid = Int8Array;
const W = BOARD_SIZE + 2;
const EMPTY = -1;
const EDGE = -2;
const index = (x: number, y: number) => (y + 1) * W + x + 1;

export function gridOf(board: GameState['board']): Grid {
  const grid = new Int8Array(W * W).fill(EDGE);
  board.forEach((row, y) =>
    row.forEach((owner, x) => {
      grid[index(x, y)] = owner ?? EMPTY;
    }),
  );
  return grid;
}

type Turned = { shape: Shape; cells: { x: number; y: number }[] };
/** The squares of every orientation of every piece. */
const TURNED = Object.fromEntries(
  ALL_PIECE_IDS.map((id) => [
    id,
    ORIENTATIONS[id].map((shape) => ({
      shape,
      cells: shape.flatMap((row, y) =>
        row.flatMap((v, x) => (v ? [{ x, y }] : [])),
      ),
    })),
  ]),
) as Record<PieceId, Turned[]>;

/** Empty and not beside the player's own colour. */
const free = (grid: Grid, i: number, pid: PlayerId) =>
  grid[i] === EMPTY &&
  grid[i + 1] !== pid &&
  grid[i - 1] !== pid &&
  grid[i + W] !== pid &&
  grid[i - W] !== pid;

const touches = (grid: Grid, i: number, pid: PlayerId) =>
  grid[i + W + 1] === pid ||
  grid[i + W - 1] === pid ||
  grid[i - W + 1] === pid ||
  grid[i - W - 1] === pid;

/** Cells a piece of `pid` can start from, as grid indexes. */
export function gridAnchors(
  grid: Grid,
  pid: PlayerId,
  hasPlayed: boolean,
): number[] {
  if (!hasPlayed) {
    const corner = PLAYER_CORNERS[pid];
    const i = index(corner.x, corner.y);
    return free(grid, i, pid) ? [i] : [];
  }
  const out: number[] = [];
  for (let i = W + 1; i < W * (W - 1) - 1; i++) {
    if (grid[i] === EMPTY && touches(grid, i, pid) && free(grid, i, pid)) {
      out.push(i);
    }
  }
  return out;
}

const canLie = (
  grid: Grid,
  { cells }: Turned,
  x: number,
  y: number,
  pid: PlayerId,
) => {
  for (const c of cells) {
    const cx = x + c.x;
    const cy = y + c.y;
    if (cx < 0 || cy < 0 || cx >= BOARD_SIZE || cy >= BOARD_SIZE) return false;
    if (!free(grid, index(cx, cy), pid)) return false;
  }
  return true;
};

/** Where `pieceId` fits, or only the first spot found. */
export function placementsOn(
  grid: Grid,
  pid: PlayerId,
  pieceId: PieceId,
  anchors: number[],
  firstOnly = false,
): Placement[] {
  const out: Placement[] = [];
  for (const turned of TURNED[pieceId]) {
    const seen = new Set<number>();
    for (const anchor of anchors) {
      const ax = (anchor % W) - 1;
      const ay = Math.floor(anchor / W) - 1;
      for (const c of turned.cells) {
        const x = ax - c.x;
        const y = ay - c.y;
        if (x < 0 || y < 0) continue;
        const key = y * BOARD_SIZE + x;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!canLie(grid, turned, x, y, pid)) continue;
        out.push({ pieceId, shape: turned.shape, at: { x, y } });
        if (firstOnly) return out;
      }
    }
  }
  return out;
}

/** Paints a placement on the grid, or takes it off again. */
export function paint(grid: Grid, { shape, at }: Placement, value: number) {
  shape.forEach((row, y) =>
    row.forEach((v, x) => {
      if (v) grid[index(at.x + x, at.y + y)] = value;
    }),
  );
}
export const erase = (grid: Grid, placement: Placement) =>
  paint(grid, placement, EMPTY);

/** Every legal placement of one of a player's pieces. */
export function placementsFor(
  state: Pick<GameState, 'board' | 'players'>,
  pid: PlayerId,
  pieceId: PieceId,
): Placement[] {
  const grid = gridOf(state.board);
  const anchors = gridAnchors(grid, pid, state.players[pid].hasPlayed);
  return placementsOn(grid, pid, pieceId, anchors);
}

/** The pieces in a player's hand that fit nowhere any more. */
export function stuckPieces(
  state: Pick<GameState, 'board' | 'players'>,
  pid: PlayerId,
): PieceId[] {
  const grid = gridOf(state.board);
  const player = state.players[pid];
  const anchors = gridAnchors(grid, pid, player.hasPlayed);
  return player.remaining.filter(
    (id) => !placementsOn(grid, pid, id, anchors, true).length,
  );
}
