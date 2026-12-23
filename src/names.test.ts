import { cleanName } from './names';
import { buildPlayers } from './state/helpers';

describe('names', () => {
  it('keeps one short line', () => {
    expect(cleanName('  Ama \n  B. ')).toBe('Ama B.');
    expect(cleanName('Maximilianos the Great')).toBe('Maximilianos');
    expect(cleanName('🎲'.repeat(20))).toBe('🎲'.repeat(12));
    expect(cleanName('   ')).toBe('');
    expect(cleanName(7)).toBe('');
  });

  it('numbers those who gave none, and names no bots', () => {
    expect(buildPlayers(4, ['Ama', ' ']).map((p) => p.name)).toEqual([
      'Ama',
      'Player 2',
      'Player 3',
      'Player 4',
    ]);
    expect(buildPlayers(1, ['Ama']).some((p) => p.name)).toBe(false);
  });
});
