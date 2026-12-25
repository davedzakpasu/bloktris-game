import { BOARD_SIZE } from '../../constants';
import { PIECE_SIZES } from '../../pieces';
import type { PlacedPiece, PlayerId, PlayerState } from '../../types';
import { playerLabel } from '../colors';

const third = (v: number) => Math.min(2, Math.floor((3 * v) / BOARD_SIZE));

/** The part of the board under the middle of a piece. */
function areaOf({ at, shape }: PlacedPiece) {
  const row = third(at.y + shape.length / 2);
  const column = third(at.x + shape[0].length / 2);
  if (row === 1 && column === 1) return 'in the middle';
  return [['top', '', 'bottom'][row], ['left', '', 'right'][column]]
    .filter(Boolean)
    .join(' ');
}

/** A move for screen readers: "Yellow placed 5 squares, top right." */
export function describeMove(
  move: PlacedPiece,
  players: PlayerState[],
  you: PlayerId | null,
) {
  const size = PIECE_SIZES[move.pieceId];
  const who = move.player === you ? 'You' : playerLabel(players[move.player]);
  return `${who} placed ${size} ${size === 1 ? 'square' : 'squares'}, ${areaOf(move)}.`;
}
