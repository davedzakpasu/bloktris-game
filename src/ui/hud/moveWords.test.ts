import { buildPlayers } from '../../state/helpers';
import type { PlacedPiece } from '../../types';
import { describeMove } from './moveWords';

const move = (x: number, y: number): PlacedPiece => ({
  pieceId: 'I5',
  player: 1,
  at: { x, y },
  shape: [[1, 1, 1, 1, 1]],
});

describe('describeMove', () => {
  const players = buildPlayers(1);

  it('says who, how much and where', () => {
    expect(describeMove(move(15, 0), players, 0)).toBe(
      'Yellow placed 5 squares, top right.',
    );
    expect(describeMove(move(8, 10), players, 0)).toBe(
      'Yellow placed 5 squares, in the middle.',
    );
    expect(describeMove(move(0, 10), players, 0)).toBe(
      'Yellow placed 5 squares, left.',
    );
  });

  it('says "You" to the player, and "1 square"', () => {
    const one: PlacedPiece = {
      pieceId: 'P1',
      player: 0,
      at: { x: 0, y: 19 },
      shape: [[1]],
    };
    expect(describeMove(one, players, 0)).toBe(
      'You placed 1 square, bottom left.',
    );
    expect(describeMove(one, players, null)).toBe(
      'Blue placed 1 square, bottom left.',
    );
  });
});
