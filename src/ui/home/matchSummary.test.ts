import { buildPlayers } from '../../state/helpers';
import { initial } from '../../state/reducer';
import { matchSummary } from './matchSummary';

describe('matchSummary', () => {
  it('says who is playing and whose turn it is', () => {
    const vsBots = { ...initial, players: buildPlayers(1) };
    expect(matchSummary({ ...vsBots, current: 0 })).toBe(
      'Vs 3 bots · Your turn (Blue)',
    );
    expect(matchSummary({ ...vsBots, current: 2 })).toBe(
      'Vs 3 bots · Red’s turn (bot)',
    );
    expect(
      matchSummary({ ...initial, players: buildPlayers(4), current: 3 }),
    ).toBe('4 players · Green’s turn');
  });

  it('is empty before a match exists', () => {
    expect(matchSummary(initial)).toBe('');
  });
});
