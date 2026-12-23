import { botMove } from './bots';
import { BOARD_SIZE } from './constants';
import { ORIENTATIONS } from './pieces';
import { placementsFor, stuckPieces } from './placements';
import { isLegalMove } from './rules';
import { initial, reducer } from './state/reducer';
import type { BotLevel, GameState } from './types';

const start = (seed: string, botLevel?: BotLevel) => {
  let s = reducer(initial, { type: 'START', humans: 1, seed, botLevel });
  while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
  return reducer(s, { type: 'MARK_ROLL_SHOWN' });
};
/** Lets the bots play this many moves for everyone. */
const playOn = (s: GameState, moves: number) => {
  for (let i = 0; i < moves && !s.winnerIds; i++) {
    const move = botMove(s, s.current);
    s = reducer(
      s,
      move
        ? { type: 'PLACE', pid: s.current, ...move }
        : { type: 'SKIP', pid: s.current },
    );
  }
  return s;
};

describe('placements', () => {
  it.each([0, 1, 13, 40, 60])('agree with the rules after %i moves', (n) => {
    const s = playOn(start('placements'), n);
    for (const p of s.players) {
      const stuck = stuckPieces(s, p.id);
      for (const id of p.remaining) {
        const byRules: string[] = [];
        for (const shape of ORIENTATIONS[id])
          for (let y = 0; y < BOARD_SIZE; y++)
            for (let x = 0; x < BOARD_SIZE; x++)
              if (isLegalMove(s, p.id, shape, { x, y }))
                byRules.push(`${shape.join('/')} ${x},${y}`);
        const found = placementsFor(s, p.id, id).map(
          ({ shape, at }) => `${shape.join('/')} ${at.x},${at.y}`,
        );
        expect(found.sort()).toEqual(byRules.sort());
        expect(stuck.includes(id)).toBe(!byRules.length);
      }
    }
  });
});

describe('bots', () => {
  it.each<BotLevel>(['easy', 'normal', 'hard'])(
    'play a whole match by the rules (%s)',
    (level) => {
      let s = start('whole', level);
      while (!s.winnerIds) {
        const next = playOn(s, 1);
        expect(next).not.toBe(s); // the reducer took the move
        s = next;
      }
      expect(s.history.length).toBeGreaterThan(40);
    },
  );

  it('answer the same position the same way, but not in another match', () => {
    const game = (seed: string) =>
      playOn(start(seed), 8).history.map((m) => [m.pieceId, m.at]);
    expect(game('one')).toEqual(game('one'));
    expect(game('one')).not.toEqual(game('two'));
  });
});
