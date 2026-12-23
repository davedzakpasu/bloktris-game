import { BOARD_SIZE } from './constants';
import { PIECE_SIZES } from './pieces';
import {
  erase,
  gridAnchors,
  gridOf,
  paint,
  placementsOn,
  type Placement,
} from './placements';
import { seededRandom } from './state/turnOrder';
import type { BotLevel, GameState, PlayerId } from './types';

type Style = {
  /** How much luck there is in a move, in points (a square is worth 8). */
  luck: number;
  /** How many of the best-looking moves are thought through. */
  depth: number;
  /** What an opening of its own is worth, and a rival's costs. */
  own: number;
  rival: number;
  /** What a square it could still place afterwards is worth. */
  hand: number;
};

const STYLES: Record<BotLevel, Style> = {
  easy: { luck: 60, depth: 1, own: 0, rival: 0, hand: 0 },
  normal: { luck: 16, depth: 8, own: 2, rival: 0.4, hand: 0 },
  hard: { luck: 2, depth: 20, own: 2.5, rival: 0.9, hand: 0.8 },
};

/** Until each player has made this many moves, bots head for the middle. */
const OPENING_TURNS = 4;
/** From this many pieces on, a hard bot checks what still fits afterwards. */
const SMALL_HAND = 11;

/**
 * The bot's move, or null when nothing fits. The same position in the same
 * match always gets the same answer, but another match plays differently.
 */
export function botMove(
  state: GameState,
  pid: PlayerId,
  level: BotLevel = state.meta?.botLevel ?? 'normal',
  random: () => number = seededRandom(
    `${state.meta?.rngSeed}-M-${state.history.length}`,
  ),
): Placement | null {
  const style = STYLES[level];
  const grid = gridOf(state.board);
  const me = state.players[pid];
  const anchors = gridAnchors(grid, pid, me.hasPlayed);
  const opening = state.history.length < OPENING_TURNS * 4;
  const mid = BOARD_SIZE / 2;

  const moves = me.remaining.flatMap((id) =>
    placementsOn(grid, pid, id, anchors).map((move) => {
      const { at, shape } = move;
      const fromMiddle =
        Math.abs(at.x + shape[0].length / 2 - mid) +
        Math.abs(at.y + shape.length / 2 - mid);
      return {
        move,
        score:
          PIECE_SIZES[id] * 8 -
          (opening ? fromMiddle : 0) +
          random() * style.luck,
      };
    }),
  );
  if (!moves.length) return null;
  moves.sort((a, b) => b.score - a.score);
  if (style.depth < 2) return moves[0].move;

  const rivals = state.players.filter(
    (p) => p.id !== pid && p.active && p.hasPlayed,
  );
  const best = moves.slice(0, style.depth).map(({ move, score }) => {
    paint(grid, move, pid);
    const openings = gridAnchors(grid, pid, true);
    let value = score + style.own * openings.length;
    for (const p of rivals) {
      value -= style.rival * gridAnchors(grid, p.id, true).length;
    }
    if (style.hand && me.remaining.length <= SMALL_HAND) {
      for (const id of me.remaining) {
        if (id === move.pieceId) continue;
        if (placementsOn(grid, pid, id, openings, true).length) {
          value += style.hand * PIECE_SIZES[id] * 4;
        }
      }
    }
    erase(grid, move);
    return { move, value };
  });
  return best.reduce((a, b) => (b.value > a.value ? b : a)).move;
}
