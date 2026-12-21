import { BOARD_SIZE } from './constants';
import { ORIENTATIONS } from './pieces';
import {
  Coord,
  GameState,
  PieceId,
  PlayerId,
  PlayerState,
  Shape,
} from './types';

export const PLAYER_COLORS = ['blue', 'yellow', 'red', 'green'] as const;

export const PLAYER_CORNERS: Record<PlayerId, Coord> = {
  0: { x: 0, y: 0 },
  1: { x: BOARD_SIZE - 1, y: 0 },
  2: { x: BOARD_SIZE - 1, y: BOARD_SIZE - 1 },
  3: { x: 0, y: BOARD_SIZE - 1 },
};

export function isInsideBoard(
  shape: Shape,
  at: Coord,
  boardW = BOARD_SIZE,
  boardH = BOARD_SIZE,
): boolean {
  const h = shape.length,
    w = shape[0].length;
  return at.x >= 0 && at.y >= 0 && at.x + w <= boardW && at.y + h <= boardH;
}

export function wouldOverlap(
  board: (PlayerId | null)[][],
  shape: number[][],
  at: { x: number; y: number },
): boolean {
  const H = board.length;
  const W = board[0]?.length ?? BOARD_SIZE;
  const h = shape.length,
    w = shape[0].length;

  for (let sy = 0; sy < h; sy++) {
    for (let sx = 0; sx < w; sx++) {
      if (!shape[sy][sx]) continue;
      const gx = at.x + sx,
        gy = at.y + sy;

      if (gx < 0 || gy < 0 || gx >= W || gy >= H) return true; // OOB = collide
      const row = board[gy];
      if (!row) return true;
      if (row[gx] !== null) return true;
    }
  }
  return false;
}

const DIR4 = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];
const DIAG4 = [
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

// Collect empty cells that are diagonal-adjacent to pid (and not side-adjacent).
function diagonalAnchors(board: (PlayerId | null)[][], pid: PlayerId): Coord[] {
  const H = board.length;
  const W = board[0]?.length ?? BOARD_SIZE;
  const out: Coord[] = [];
  for (let y = 0; y < H; y++) {
    const row = board[y];
    if (!row) continue;
    for (let x = 0; x < W; x++) {
      if (row[x] !== null) continue; // must be empty

      // must have at least one diagonal neighbor of same color
      let hasDiag = false;
      for (const d of DIAG4) {
        const nx = x + d.x,
          ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (board[ny]?.[nx] === pid) {
          hasDiag = true;
          break;
        }
      }
      if (!hasDiag) continue;

      // must not touch same color by side at this anchor cell
      let sideTouch = false;
      for (const d of DIR4) {
        const nx = x + d.x,
          ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (board[ny]?.[nx] === pid) {
          sideTouch = true;
          break;
        }
      }
      if (!sideTouch) out.push({ x, y });
    }
  }
  return out;
}

export function touchSideSame(
  board: (PlayerId | null)[][],
  pid: PlayerId,
  shape: Shape,
  at: Coord,
): boolean {
  const H = board.length;
  const W = board[0]?.length ?? BOARD_SIZE;
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[0].length; x++) {
      if (!shape[y][x]) continue;
      const gx = at.x + x,
        gy = at.y + y;
      for (const d of DIR4) {
        const nx = gx + d.x,
          ny = gy + d.y;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (board[ny]?.[nx] === pid) return true;
      }
    }
  }
  return false;
}

export function touchCornerSame(
  board: (PlayerId | null)[][],
  pid: PlayerId,
  shape: Shape,
  at: Coord,
): boolean {
  const H = board.length;
  const W = board[0]?.length ?? BOARD_SIZE;
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[0].length; x++) {
      if (!shape[y][x]) continue;
      const gx = at.x + x,
        gy = at.y + y;
      for (const d of DIAG4) {
        const nx = gx + d.x,
          ny = gy + d.y;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (board[ny]?.[nx] === pid) return true;
      }
    }
  }
  return false;
}

export function firstMoveCoversCorner(
  shape: Shape,
  at: Coord,
  corner: Coord,
): boolean {
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[0].length; x++) {
      if (shape[y][x] && at.x + x === corner.x && at.y + y === corner.y) {
        return true;
      }
    }
  }
  return false;
}

export function isLegalMove(
  state: GameState,
  pid: PlayerId,
  shape: Shape,
  at: Coord,
): boolean {
  const boardH = state.board.length || BOARD_SIZE;
  const boardW = state.board[0]?.length || BOARD_SIZE;

  if (!isInsideBoard(shape, at, boardW, boardH)) return false;
  if (wouldOverlap(state.board, shape, at)) return false;
  if (touchSideSame(state.board, pid, shape, at)) return false;

  const player = state.players[pid];
  if (!player.hasPlayed) {
    return firstMoveCoversCorner(shape, at, PLAYER_CORNERS[pid]);
  } else {
    return touchCornerSame(state.board, pid, shape, at);
  }
}

export function applyMove(
  state: GameState,
  pid: PlayerId,
  pieceId: string,
  shape: Shape,
  at: Coord,
): GameState {
  const board = state.board.map((row) => [...row]);

  // (legal by caller) – direct paint
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[0].length; x++) {
      if (shape[y][x]) board[at.y + y][at.x + x] = pid;
    }
  }

  const players = state.players.map((p) =>
    p.id !== pid
      ? p
      : {
          ...p,
          hasPlayed: true,
          remaining: p.remaining.filter((id) => id !== pieceId),
        },
  );

  const history = [
    ...state.history,
    { pieceId: pieceId as PieceId, player: pid, at, shape },
  ];

  const next = nextPlayer(players, pid, board);

  // Winners are decided by the caller (reducer) once scores are refreshed;
  // `players` here still carries pre-move scores.
  return { ...state, board, players, history, current: next, winnerIds: null };
}

/** Next seat after `cur` that is still active and has a legal move; `cur` if none. */
export function nextPlayer(
  players: PlayerState[],
  cur: PlayerId,
  board: (PlayerId | null)[][],
): PlayerId {
  for (let i = 1; i <= 4; i++) {
    const pid = ((cur + i) % 4) as PlayerId;
    if (players[pid].active && hasAnyLegalMove(players, pid, board)) return pid;
  }
  return cur; // frozen; gameOver detection will handle
}

export function hasAnyLegalMove(
  players: PlayerState[],
  pid: PlayerId,
  board: (PlayerId | null)[][],
): boolean {
  const dummy: GameState = {
    board,
    players,
    current: pid,
    history: [],
    winnerIds: null,
  };
  const p = players[pid];

  const anchors = !p.hasPlayed
    ? [PLAYER_CORNERS[pid]]
    : diagonalAnchors(board, pid);

  if (anchors.length === 0) return false;

  for (const pieceId of p.remaining) {
    const orients = ORIENTATIONS[pieceId]; // precomputed, no cycles now
    for (const o of orients) {
      // precompute filled local offsets
      const cells: Coord[] = [];
      for (let yy = 0; yy < o.length; yy++)
        for (let xx = 0; xx < o[0].length; xx++)
          if (o[yy][xx]) cells.push({ x: xx, y: yy });

      for (const anchor of anchors) {
        for (const c of cells) {
          const at = { x: anchor.x - c.x, y: anchor.y - c.y };
          if (isLegalMove(dummy, pid, o, at)) return true;
        }
      }
    }
  }
  return false;
}

/**
 * The cells where `pid` could start a legal move right now: its free corner
 * contacts (or its starting corner before its first move) that at least one
 * of its remaining pieces can cover legally. The HUD marks these on the board.
 */
export function playableAnchors(
  players: PlayerState[],
  pid: PlayerId,
  board: (PlayerId | null)[][],
): Coord[] {
  const p = players[pid];
  if (!p || !p.active) return [];
  const dummy: GameState = {
    board,
    players,
    current: pid,
    history: [],
    winnerIds: null,
  };
  const anchors = !p.hasPlayed
    ? [PLAYER_CORNERS[pid]]
    : diagonalAnchors(board, pid);

  return anchors.filter((anchor) =>
    p.remaining.some((pieceId) =>
      ORIENTATIONS[pieceId].some((o) => {
        for (let yy = 0; yy < o.length; yy++)
          for (let xx = 0; xx < o[0].length; xx++) {
            if (!o[yy][xx]) continue;
            const at = { x: anchor.x - xx, y: anchor.y - yy };
            if (isLegalMove(dummy, pid, o, at)) return true;
          }
        return false;
      }),
    ),
  );
}

export function isGameOver(
  players: PlayerState[],
  board: (PlayerId | null)[][],
): boolean {
  const anyone = [0, 1, 2, 3].some((pid) => {
    const p = players[pid as PlayerId];
    return p.active && hasAnyLegalMove(players, pid as PlayerId, board);
  });
  return !anyone;
}

/** Highest score wins (see `scoreBreakdown`); ties share the win. */
export function pickWinners(players: PlayerState[]): PlayerId[] {
  const best = Math.max(...players.map((p) => p.score));
  return players.filter((p) => p.score === best).map((p) => p.id as PlayerId);
}
