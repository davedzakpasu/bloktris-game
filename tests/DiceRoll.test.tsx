import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { Animated } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider, useGame } from '../src/GameProvider';
import { initial, reducer, type Action } from '../src/state/reducer';
import { playDie } from '../src/sfx';
import type { GameState } from '../src/types';
import { LEAVE_MS } from '../src/ui/diceRoll/DiceStage';
import { HUD } from '../src/ui/HUD';

/** The board takes taps too, but screen readers only get the button. */
const HIDDEN = { includeHiddenElements: true };

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

let dispatch: React.Dispatch<Action> = () => {};
let latest: GameState;
function Harness() {
  const game = useGame();
  dispatch = game.dispatch;
  latest = game.state;
  return game.state.players.length === 4 ? <HUD /> : null;
}

async function renderRoll(humans: 1 | 4, seed: string) {
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <GameProvider>
        <Harness />
      </GameProvider>
    </SafeAreaProvider>,
  );
  act(() => dispatch({ type: 'START', humans, seed }));
  await act(async () => {}); // whether motion is reduced
}

/** The match's states after each person's roll. */
function play(humans: 1 | 4, seed: string) {
  const states = [reducer(initial, { type: 'START', humans, seed })];
  while (states[states.length - 1].meta?.rollPending)
    states.push(reducer(states[states.length - 1], { type: 'HUMAN_ROLL' }));
  return states;
}
/** A seed whose rolls go a certain way. */
function seedWhere(humans: 1 | 4, ok: (states: GameState[]) => boolean) {
  for (let i = 0; i < 2000; i++) if (ok(play(humans, `s${i}`))) return `s${i}`;
  throw new Error('no such seed');
}
const rollsIn = (s: GameState) => s.meta!.rolls!;
/** Step by step, as each move starts from what the last one left. */
const wait = (ms: number) => {
  for (let t = 0; t < ms; t += 100) act(() => jest.advanceTimersByTime(100));
};
const settle = () => wait(4500);

describe('dice roll on the board', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('bloktris.help.seen.v1', '1');
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it("throws the bots' dice with the player's, once, then shows the order", async () => {
    const noTies = (s: GameState[]) =>
      rollsIn(s[s.length - 1]).every((r) => r.length === 1);
    const seed = seedWhere(1, noTies);
    await renderRoll(1, seed);
    expect(screen.getByLabelText('You')).toBeOnTheScreen();
    expect(screen.getByText('You vs 3 Normal bots')).toBeOnTheScreen();

    fireEvent.press(screen.getByText('Roll the dice'));
    fireEvent.press(screen.getByTestId('dice-stage', HIDDEN)); // already rolling
    expect(screen.getByText('Rolling…')).toBeOnTheScreen();
    expect(latest.meta?.rollPending).toBe(true);
    expect(playDie).not.toHaveBeenCalled(); // still in the air
    settle();
    expect(playDie).toHaveBeenCalled();

    const { order, lastRoll } = play(1, seed)[1].meta!;
    const place = order!.indexOf(0);
    const color = ['Blue', 'Yellow', 'Red', 'Green'][place];
    const nth = ['1st', '2nd', '3rd', '4th'][place];
    expect(
      screen.getByText(`You go ${place ? nth : 'first'}, as ${color}`),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        `You, rolled ${lastRoll![place].rolls[0]}, plays ${color}, ${nth}`,
      ),
    ).toBeOnTheScreen();

    fireEvent.press(screen.getByText('Start game'));
    wait(200);
    expect(latest.meta?.showedRollOnce).toBe(true);
    expect(latest.players[place].isBot).toBe(false);
    expect(screen.queryByTestId('dice-stage', HIDDEN)).toBeNull();

    // The match is set up before anyone's turn shows or a bot plays, but the
    // player can already take a piece.
    expect(screen.getByTestId('corner-pulse')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/playing now/)).toBeNull();
    fireEvent.press(screen.getByLabelText('I5 piece, 5 squares'));
    expect(
      screen.getByLabelText('I5 piece, 5 squares, in your hand'),
    ).toBeOnTheScreen();
    expect(latest.history).toHaveLength(0);
    wait(1000);
    expect(screen.queryByTestId('corner-pulse')).toBeNull();
    expect(screen.getByLabelText(/playing now/)).toBeOnTheScreen();
  });

  it('gives the dice back to those who tied', async () => {
    const seed = seedWhere(1, (s) => s.length === 3);
    await renderRoll(1, seed);
    fireEvent.press(screen.getByText('Roll the dice'));
    settle();
    const value = rollsIn(play(1, seed)[1])[0][0];
    expect(screen.getByText(/^You tied with .*Bot \d$/)).toBeOnTheScreen();
    expect(
      screen.getByText(new RegExp(`^You each rolled a ${value}\\.`)),
    ).toBeOnTheScreen();

    // A tap on the board does the same as the button.
    fireEvent.press(screen.getByTestId('dice-stage', HIDDEN));
    settle();
    expect(latest.meta?.rolls?.[0]).toHaveLength(2);
    settle();
    expect(screen.getByText('Start game')).toBeOnTheScreen();
  });

  it('lets tied bots roll again by themselves before the order shows', async () => {
    const seed = seedWhere(
      1,
      (s) => s.length === 2 && rollsIn(s[1]).some((r) => r.length === 2),
    );
    await renderRoll(1, seed);
    fireEvent.press(screen.getByText('Roll the dice'));
    // Recorded once the dice lie still (throws are random, up to 4 s with the
    // pause after them), but not told before it is seen.
    for (let t = 0; latest.meta?.rollPending && t < 5000; t += 100) wait(100);
    expect(latest.meta?.rollPending).toBe(false);
    expect(screen.queryByText(/^You go/)).toBeNull();
    settle();
    settle();
    expect(screen.getByText(/^You go/)).toBeOnTheScreen();
    expect(screen.getAllByText(/^Rolled \d, \d/).length).toBeGreaterThan(1);
  });

  it('shows the dice again for a rematch', async () => {
    const seed = seedWhere(1, (s) =>
      rollsIn(s[s.length - 1]).every((r) => r.length === 1),
    );
    await renderRoll(1, seed);
    fireEvent.press(screen.getByText('Roll the dice'));
    settle();
    const timing = jest.spyOn(Animated, 'timing');
    const fades = () =>
      timing.mock.calls.filter(
        ([, to]) => to.toValue === 0 && to.duration === LEAVE_MS,
      ).length;
    fireEvent.press(screen.getByText('Start game'));
    wait(LEAVE_MS);
    expect(fades()).toBeGreaterThan(0); // the first match's dice go
    timing.mockClear();

    act(() => dispatch({ type: 'START', humans: 1, seed }));
    wait(1000);
    expect(screen.getByTestId('dice-stage', HIDDEN)).toBeTruthy();
    expect(fades()).toBe(0);
    timing.mockRestore();
  });

  it('asks each person in turn on a shared device', async () => {
    const seed = seedWhere(4, (s) => s.length === 5);
    await renderRoll(4, seed);
    for (let n = 1; n <= 4; n++) {
      expect(screen.getByText(`Player ${n}, your roll`)).toBeOnTheScreen();
      fireEvent.press(screen.getByText('Roll the die'));
      settle();
    }
    const first = play(4, seed)[4].meta!.order![0] + 1;
    expect(
      screen.getByText(`Player ${first} goes first, as Blue`),
    ).toBeOnTheScreen();
  });
});
