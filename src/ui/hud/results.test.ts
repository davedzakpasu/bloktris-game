import AsyncStorage from '@react-native-async-storage/async-storage';
import { BEST_KEY, recordScore } from '../../bestScore';
import { buildPlayers } from '../../state/helpers';
import { initial } from '../../state/reducer';
import type { GameState, PieceId } from '../../types';
import { describeBest, describeResult, signed } from './results';

/** A finished match with these pieces left, seat by seat. */
const over = (...hands: PieceId[][]): GameState => ({
  ...initial,
  players: buildPlayers(1).map((p) => ({ ...p, remaining: hands[p.id] })),
});

describe('describeResult', () => {
  it('tells the player how they did', () => {
    const lost = describeResult(over(['I4'], ['P1'], ['I5'], ['L3']), 0);
    expect(lost.title).toBe('You came 3rd');
    expect(lost.line).toBe('3 points behind Yellow.');
    expect(lost.won).toBe(false);
    expect(lost.ranked.map((r) => r.id)).toEqual([1, 3, 0, 2]);
    expect(lost.ranked.map((r) => r.winner)).toEqual([
      true,
      false,
      false,
      false,
    ]);

    const won = describeResult(over([], ['P1'], ['I5'], ['I5']), 0);
    expect([won.title, won.line]).toEqual([
      'You win!',
      '16 points clear of the rest.',
    ]);
    const tied = describeResult(over(['P1'], ['P1'], ['I5'], ['I5']), 0);
    expect([tied.title, tied.won]).toEqual(['You tied for first', true]);
    expect(tied.ranked.map((r) => r.winner)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    const level = describeResult(over(['I5'], ['P1'], ['I5'], ['L3']), 0);
    expect(level.title).toBe('You tied for 3rd');
  });

  it('names the winners on a shared device', () => {
    expect(
      describeResult(over(['I5'], ['I5'], ['P1'], ['I5']), null).title,
    ).toBe('Red wins');
    expect(
      describeResult(over(['P1'], ['I5'], ['P1'], ['P1']), null).title,
    ).toBe('Blue, Red and Green tie');
  });
});

describe('best score', () => {
  beforeEach(() => AsyncStorage.clear());

  it('is kept per level, and only when beaten', async () => {
    expect(await recordScore('hard', -20)).toBeUndefined();
    expect(await recordScore('hard', -30)).toBe(-20);
    expect(await recordScore('hard', -9)).toBe(-20);
    expect(await recordScore('hard', 15)).toBe(-9);
    expect(await recordScore('easy', 0)).toBeUndefined();
  });

  it('survives an unreadable save', async () => {
    await AsyncStorage.setItem(BEST_KEY, '{nope');
    expect(await recordScore('normal', -5)).toBeUndefined();
    expect(await recordScore('normal', -6)).toBe(-5);
  });

  it('is put into words', () => {
    expect(describeBest('hard', -9, undefined)).toBe('');
    expect(describeBest('hard', -9, -14)).toBe(
      'Your new best against Hard bots, up from −14.',
    );
    expect(describeBest('easy', -9, 15)).toBe(
      'Your best against Easy bots is +15.',
    );
    expect(signed(0)).toBe('0');
  });
});
