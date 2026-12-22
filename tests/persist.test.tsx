import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import React from 'react';
import { Animated } from 'react-native';
import App from '../App';
import { GameProvider, useGame } from '../src/GameProvider';
import { clearMatch, loadMatch, saveMatch } from '../src/persist';
import type { Action } from '../src/state/reducer';
import { initial, reducer } from '../src/state/reducer';
import type { GameState } from '../src/types';

// Lays out with fixed insets instead of waiting for native measurement.
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const KEY = 'bloktris.match.v1';

/** A hot-seat match past the dice roll with Blue's first piece down. */
function midGame(): GameState {
  let s = reducer(initial, { type: 'START', humans: 4, seed: 'resume-seed' });
  while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
  s = reducer(s, { type: 'MARK_ROLL_SHOWN' });
  return reducer(s, {
    type: 'PLACE',
    pid: 0,
    pieceId: 'P1',
    shape: [[1]],
    at: { x: 0, y: 0 },
  });
}

beforeEach(() => AsyncStorage.clear());

describe('persist', () => {
  it('saves, loads and clears through AsyncStorage', async () => {
    const s = midGame();
    await saveMatch(s);
    expect(await AsyncStorage.getItem(KEY)).toBe(JSON.stringify(s));
    expect(await loadMatch()).toEqual(JSON.parse(JSON.stringify(s)));
    await clearMatch();
    expect(await loadMatch()).toBeNull();
  });

  it('returns null for an unreadable save', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await AsyncStorage.setItem(KEY, '{not json');
    expect(await loadMatch()).toBeNull();
  });
});

describe('GameProvider load race', () => {
  it('keeps a match started before the saved one finished loading', async () => {
    await saveMatch(midGame());
    let dispatch: React.Dispatch<Action> = () => {};
    let latest: GameState = initial;
    function Probe() {
      const g = useGame();
      dispatch = g.dispatch;
      latest = g.state;
      return null;
    }
    render(
      <GameProvider>
        <Probe />
      </GameProvider>,
    );
    // Start a new match synchronously, before loadMatch() resolves.
    act(() => dispatch({ type: 'START', humans: 1 }));
    const startedId = latest.meta?.matchId;

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(latest.meta?.matchId).toBe(startedId);
    expect(latest.history).toHaveLength(0);
    expect(latest.meta?.rollPending).toBe(true);
  });
});

describe('Resume', () => {
  it('offers Resume for a saved match and opens it', async () => {
    const saved = midGame();
    await saveMatch(saved);
    const timing = jest.spyOn(Animated, 'timing');
    render(<App />);

    fireEvent.press(await screen.findByText('Resume match'));
    // The resumed match is live on the saved player's turn, not a new roll.
    const c = saved.players[saved.current].color;
    const turnColor = c.charAt(0).toUpperCase() + c.slice(1);
    expect(
      await screen.findByLabelText(new RegExp(`^${turnColor}.*playing now$`)),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Pick a piece from the palette to begin.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Tap to roll the die')).toBeNull();
    // The board/controls fade in (they used to stay at opacity 0 on resume).
    // jest runs as iOS, where this fade uses the native driver and the
    // JS-side opacity never changes, so check that the fade-in was started.
    await waitFor(() =>
      expect(timing).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ toValue: 1, duration: 420 }),
      ),
    );
  });

  it('does not offer Resume when nothing is saved', async () => {
    render(<App />);
    await screen.findByText('Play vs 3 bots');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.queryByText('Resume match')).toBeNull();
  });
});

describe('Starting over', () => {
  it('asks first, and backing out of the dice roll keeps the saved match', async () => {
    const saved = midGame();
    await saveMatch(saved);
    render(<App />);
    await screen.findByText('Resume match');

    // Saying no stays on the menu.
    fireEvent.press(screen.getByText('Play vs 3 bots'));
    fireEvent.press(screen.getByText('Keep my match'));
    expect(screen.queryByText('Tap to roll the die')).toBeNull();

    fireEvent.press(screen.getByText('Play vs 3 bots'));
    fireEvent.press(screen.getByText('New game'));
    expect(await screen.findByText('Tap to roll the die')).toBeOnTheScreen();
    // The auto-save waits a frame: give it time to (not) run.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(await loadMatch()).toMatchObject({
      history: saved.history,
      meta: { matchId: saved.meta?.matchId },
    });

    fireEvent.press(screen.getByText('Back to menu'));
    expect(await screen.findByText('Resume match')).toBeOnTheScreen();
  });

  it('starts at once when there is no match to lose', async () => {
    render(<App />);
    fireEvent.press(await screen.findByText('Play vs 3 bots'));
    expect(await screen.findByText('Tap to roll the die')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Back to menu'));
    expect(screen.queryByText('Resume match')).toBeNull();
    expect(screen.getByText('Play vs 3 bots')).toBeOnTheScreen();
  });
});
