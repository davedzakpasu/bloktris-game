import { BOARD_SIZE } from '../constants';
import { cleanName, defaultName } from '../names';
import { ALL_PIECE_IDS, PIECE_SIZES } from '../pieces';
import { PLAYER_COLORS } from '../rules';
import { PieceId, PlacedPiece, PlayerId, PlayerState } from '../types';

export function makeEmptyBoard() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

/** Who the people are: one or four on this device, or the seats taken by
 *  people in a room online. Bots play the other seats. */
export type Humans = 1 | 4 | readonly PlayerId[];

/** With `names` (seat by seat, '' for none given), people are called so,
 *  except the one alone against bots on their device. */
export function buildPlayers(
  humans: Humans,
  names?: readonly string[],
): PlayerState[] {
  const ids: PlayerId[] = [0, 1, 2, 3];
  const people = humans === 1 ? [0] : humans === 4 ? ids : humans;
  const isBot = (id: PlayerId) => !people.includes(id);
  return ids.map((id) => ({
    id,
    color: PLAYER_COLORS[id], // placeholder; will be reassigned after dice
    remaining: [...ALL_PIECE_IDS],
    hasPlayed: false,
    isBot: isBot(id),
    ...(humans !== 1 && !isBot(id) && names
      ? { name: cleanName(names[id]) || defaultName(id) }
      : {}),
    score: 0,
    active: true,
  }));
}

/** Squares still in hand. */
export function scoreForRemaining(remaining: PieceId[]) {
  return remaining.reduce((sum, id) => sum + PIECE_SIZES[id], 0);
}

/** Bonus for placing all 21 pieces. */
export const ALL_PIECES_BONUS = 15;
/** Extra bonus when the last piece placed was the single square. */
export const MONOMINO_LAST_BONUS = 5;

export type ScoreBreakdown = {
  squaresLeft: number;
  allPlaced: boolean;
  monominoLast: boolean;
  total: number;
};

/**
 * Standard Blokus scoring: -1 per square left in hand; a player who placed
 * every piece gets +15, plus +5 if the single square was their last piece.
 * Highest score wins.
 */
export function scoreBreakdown(
  player: Pick<PlayerState, 'id' | 'remaining'>,
  history: PlacedPiece[],
): ScoreBreakdown {
  const squaresLeft = scoreForRemaining(player.remaining);
  const allPlaced = player.remaining.length === 0;
  let monominoLast = false;
  if (allPlaced) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].player === player.id) {
        monominoLast = history[i].pieceId === 'P1';
        break;
      }
    }
  }
  const total = allPlaced
    ? ALL_PIECES_BONUS + (monominoLast ? MONOMINO_LAST_BONUS : 0)
    : -squaresLeft;
  return { squaresLeft, allPlaced, monominoLast, total };
}

/** Returns `players` with `score` recomputed from their hands and `history`. */
export function withScores<P extends PlayerState>(
  players: P[],
  history: PlacedPiece[],
): P[] {
  return players.map((p) => ({
    ...p,
    score: scoreBreakdown(p, history).total,
  }));
}
