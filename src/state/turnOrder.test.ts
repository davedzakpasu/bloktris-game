import type { GameState, PlayerId } from '../types';
import { initial, reducer } from './reducer';
import { advanceRolls, seatOrder, tiedGroups } from './turnOrder';

const start = (humans: 1 | 4, seed: string) =>
  reducer(initial, { type: 'START', humans, seed });
const roll = (s: GameState) => reducer(s, { type: 'HUMAN_ROLL' });

describe('seatOrder', () => {
  it('puts the highest first roll first', () => {
    expect(seatOrder([[2], [6], [1], [4]])).toEqual([1, 3, 0, 2]);
  });

  it('uses re-rolls only between the players who tied', () => {
    // Seats 0 and 2 tied on 6; their low re-rolls still beat seat 1's 5.
    expect(seatOrder([[6, 1], [5], [6, 2], [3]])).toEqual([2, 0, 1, 3]);
    // Tied twice.
    expect(seatOrder([[4, 3, 1], [4, 3, 5], [4, 6], [2]])).toEqual([
      2, 1, 0, 3,
    ]);
  });
});

describe('tiedGroups', () => {
  it('finds each group of tied seats', () => {
    expect(tiedGroups([[5], [2], [5], [2]])).toEqual([
      [0, 2],
      [1, 3],
    ]);
    // Already settled by a re-roll.
    expect(tiedGroups([[5, 1], [2], [5, 4], [3]])).toEqual([]);
  });
});

describe('advanceRolls', () => {
  it('settles ties between bots without asking anyone', () => {
    const isBot = (s: PlayerId) => s !== 0;
    const { rolls, queue } = advanceRolls('x', [[6], [2], [2], [4]], isBot);
    expect(queue).toEqual([]);
    expect(tiedGroups(rolls)).toEqual([]);
    expect(rolls[0]).toEqual([6]);
    expect(rolls[1].length).toBeGreaterThan(1);
  });

  it('asks only the tied human to roll again; tied bots just do', () => {
    const isBot = (s: PlayerId) => s !== 0;
    const next = advanceRolls('x', [[5], [5], [1], [4]], isBot);
    expect(next.queue).toEqual([0]);
    expect(next.ties).toEqual([[0, 1]]);
    expect(next.rolls[0]).toEqual([5]);
    expect(next.rolls[1]).toHaveLength(2);
  });
});

describe('HUMAN_ROLL with ties', () => {
  it.each([1, 4] as const)('prompts tied humans until settled (%i)', (n) => {
    let rerolls = 0;
    for (let i = 0; i < 60; i++) {
      let s = start(n, `t${i}`);
      for (let k = 0; k < n; k++) s = roll(s);
      while (s.meta?.rollPending) {
        // Still rolling only because the next player is in a tie.
        const next = s.meta.rollQueue![0];
        expect(s.meta.ties!.flat()).toContain(next);
        expect(s.players[next].isBot).toBe(false);
        expect(s.meta.lastRoll).toBeUndefined();
        const before = s.meta.rolls![next].length;
        s = roll(s);
        expect(s.meta!.rolls![next]).toHaveLength(before + 1);
        rerolls++;
      }
      const { rolls, order, lastRoll } = s.meta!;
      expect(tiedGroups(rolls!)).toEqual([]);
      expect(lastRoll!.map((r) => r.rolls)).toEqual(
        order!.map((seat) => rolls![seat]),
      );
      const firsts = lastRoll!.map((r) => r.rolls[0]);
      expect(firsts).toEqual([...firsts].sort((a, b) => b - a));
    }
    expect(rerolls).toBeGreaterThan(5);
  });
});
