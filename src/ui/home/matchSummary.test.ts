import { buildPlayers } from '../../state/helpers';
import { initial } from '../../state/reducer';
import { matchSummary } from './matchSummary';

describe('matchSummary', () => {
  it('says whose turn it is and how many pieces you have left', () => {
    const vsBots = { ...initial, players: buildPlayers(1) };
    expect(matchSummary({ ...vsBots, current: 0 })).toBe(
      'Your turn (Blue), 21\u00a0pieces\u00a0left',
    );
    expect(matchSummary({ ...vsBots, current: 2 })).toBe(
      'Red’s turn, you have 21\u00a0pieces\u00a0left',
    );
    const last = vsBots.players.map((p) => ({
      ...p,
      remaining: p.remaining.slice(0, 1),
    }));
    expect(matchSummary({ ...vsBots, players: last, current: 0 })).toBe(
      'Your turn (Blue), 1\u00a0piece\u00a0left',
    );
    expect(
      matchSummary({ ...initial, players: buildPlayers(4), current: 3 }),
    ).toBe('4 players, Green’s turn');
  });

  it('is empty before a match exists', () => {
    expect(matchSummary(initial)).toBe('');
  });
});
