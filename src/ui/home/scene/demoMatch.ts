import { ORIENTATIONS, PIECE_SIZES } from '../../../pieces';
import { applyMove, isLegalMove, playableAnchors } from '../../../rules';
import { buildPlayers, makeEmptyBoard } from '../../../state/helpers';
import type { GameState, PlacedPiece } from '../../../types';

/** The match the home board plays by itself: real rules, relaxed players. */
export const newDemo = (): GameState => ({
  board: makeEmptyBoard(),
  players: buildPlayers(4),
  current: 0,
  history: [],
  winnerIds: null,
});

/** Pieces weighed up per move: enough for a good-looking one, and quick. */
const TRIES = 5;

/**
 * Plays one move: a big piece reaching away from its corner, with some luck.
 * The state is returned as it was when the match is over.
 */
export function playDemoMove(
  state: GameState,
  random: () => number = Math.random,
): GameState {
  const pid = state.current;
  const anchors = playableAnchors(state.players, pid, state.board);
  const home = {
    x: pid === 1 || pid === 2 ? state.board.length - 1 : 0,
    y: pid >= 2 ? state.board.length - 1 : 0,
  };
  // Big pieces first, shuffled a little.
  const hand = state.players[pid].remaining
    .map((id) => ({ id, rank: PIECE_SIZES[id] + random() * 1.5 }))
    .sort((a, b) => b.rank - a.rank)
    .map((p) => p.id);

  let best: { move: PlacedPiece; score: number } | null = null;
  let fitting = 0;
  for (const pieceId of hand) {
    let fits = false;
    for (const shape of ORIENTATIONS[pieceId]) {
      for (const anchor of anchors) {
        shape.forEach((row, sy) =>
          row.forEach((v, sx) => {
            const at = { x: anchor.x - sx, y: anchor.y - sy };
            if (!v || !isLegalMove(state, pid, shape, at)) return;
            fits = true;
            const reach = Math.hypot(
              at.x + row.length / 2 - home.x,
              at.y + shape.length / 2 - home.y,
            );
            const score =
              PIECE_SIZES[pieceId] * 4 +
              Math.min(reach, 16) * 1.1 +
              random() * 10;
            if (!best || score > best.score) {
              best = { move: { pieceId, player: pid, at, shape }, score };
            }
          }),
        );
      }
    }
    if (fits && ++fitting >= TRIES) break;
  }
  const found = best as { move: PlacedPiece } | null;
  if (!found) return state;
  const { pieceId, shape, at } = found.move;
  return applyMove(state, pid, pieceId, shape, at);
}

/** Corner points where the last move touches its own colour. */
export function lastJoins({ board, history }: GameState): [number, number][] {
  const move = history[history.length - 1];
  if (!move) return [];
  const own = new Set<string>();
  move.shape.forEach((row, y) =>
    row.forEach((v, x) => v && own.add(`${move.at.x + x},${move.at.y + y}`)),
  );
  const joins = new Map<string, [number, number]>();
  own.forEach((key) => {
    const [x, y] = key.split(',').map(Number);
    for (const dx of [-1, 1]) {
      for (const dy of [-1, 1]) {
        if (own.has(`${x + dx},${y + dy}`)) continue;
        if (board[y + dy]?.[x + dx] !== move.player) continue;
        const at: [number, number] = [x + (dx + 1) / 2, y + (dy + 1) / 2];
        joins.set(at.join(), at);
      }
    }
  });
  return [...joins.values()];
}
