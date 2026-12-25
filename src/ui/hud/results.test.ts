import AsyncStorage from '@react-native-async-storage/async-storage';
import { BEST_KEY, recordScore } from '../../bestScore';
import { buildPlayers } from '../../state/helpers';
import { initial } from '../../state/reducer';
import type { GameState, PieceId } from '../../types';
import { describeBest, describeResult, resultMessage, signed } from './results';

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

describe('resultMessage', () => {
  it('tells an online match by its scores, not as one against bots', () => {
    const state = over([], ['P1'], ['I5'], ['I5']);
    expect(resultMessage(state, 0, true)).toBe(
      'I won at Bloktris online! Blue +15, Yellow \u22121, Red \u22125, Green \u22125.',
    );
  });

  it('speaks for the player against bots', () => {
    const won = over([], ['P1'], ['I5'], ['I5']);
    const hard = {
      ...won,
      meta: { ...won.meta!, botLevel: 'hard' as const },
    };
    expect(resultMessage(hard, 0)).toBe(
      'I won at Bloktris against 3 Hard bots, with a score of +15. Can you do better?',
    );
    const lost = over(['I4'], ['P1'], ['I5'], ['L3']);
    expect(resultMessage(lost, 0)).toMatch(/^I came 3rd at Bloktris/);
    const tied = over(['P1'], ['P1'], ['I5'], ['I5']);
    expect(resultMessage(tied, 0)).toMatch(/^I tied for first at Bloktris/);
  });

  it('gives everyone’s score on a shared device, best first', () => {
    const state = {
      ...initial,
      players: buildPlayers(4, ['Ama', 'Kofi', 'Esi', 'Yaw']).map((p) => ({
        ...p,
        remaining: (p.id === 1 ? [] : ['I5']) as PieceId[],
      })),
    };
    expect(resultMessage(state, null)).toBe(
      'Kofi wins at Bloktris! Kofi +15, Ama \u22125, Esi \u22125, Yaw \u22125.',
    );
  });
});
