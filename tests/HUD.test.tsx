import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { AccessibilityInfo, Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider, useGame } from '../src/GameProvider';
import { hapticInvalid, hapticPlace } from '../src/haptics';
import { setSetting } from '../src/settings';
import type { Action } from '../src/state/reducer';
import { buildPlayers, makeEmptyBoard } from '../src/state/helpers';
import type { GameState } from '../src/types';
import { HUD } from '../src/ui/HUD';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

let dispatch: React.Dispatch<Action> = () => {};
let latest: GameState;

/** Exposes dispatch/state and mounts the HUD only once a match is loaded. */
function Harness() {
  const game = useGame();
  dispatch = game.dispatch;
  latest = game.state;
  return game.state.players.length === 4 ? <HUD /> : null;
}

function renderGame() {
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <GameProvider>
        <Harness />
      </GameProvider>
    </SafeAreaProvider>,
  );
}

/** Mid-game, past the dice roll: seat 0 has one monomino left, others are out. */
function lastMoveState(): GameState {
  return {
    board: makeEmptyBoard(),
    players: buildPlayers(4).map((p) => ({
      ...p,
      remaining: p.id === 0 ? ['P1'] : [],
    })),
    current: 0,
    history: [],
    winnerIds: null,
    meta: { showedRollOnce: true },
  };
}

// Most tests aren't about the first-run "How to play": mark it seen so it
// doesn't open (and update the HUD) after a test has finished.
beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('bloktris.help.seen.v1', '1');
});

describe('HUD game over', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('renders the game-over screen when the last piece is placed', () => {
    renderGame();

    act(() => dispatch({ type: 'HYDRATE', payload: lastMoveState() }));
    expect(screen.queryByText('Final scores')).toBeNull();

    // winnerIds flips from null to set while the HUD stays mounted.
    act(() =>
      dispatch({
        type: 'PLACE',
        pid: 0,
        pieceId: 'P1',
        shape: [[1]],
        at: { x: 0, y: 0 },
      }),
    );
    expect(screen.getByText('Blue wins')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/winner/)).toHaveLength(1);
    expect(screen.getByLabelText(/^Blue: winner/)).toBeOnTheScreen();
    // Seat 0 placed every piece, the single square last: +15 +5.
    expect(screen.getByText('+20')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        'Blue: winner, +20, All placed, single square last',
      ),
    ).toBeOnTheScreen();
    // The board stays; on a shared device there are no bots to choose.
    expect(screen.getByTestId('board-input')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Hard bots')).toBeNull();
  });
});

describe('HUD celebration', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  /** Opens a match and lets the system say whether it wants less motion. */
  const open = async (state: GameState) => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: state }));
    await act(async () => {});
  };
  /** Seat 0 plays its last piece, up to the moment the result shows. */
  const win = async () => {
    await open(lastMoveState());
    act(() =>
      dispatch({
        type: 'PLACE',
        pid: 0,
        pieceId: 'P1',
        shape: [[1]],
        at: { x: 0, y: 0 },
      }),
    );
    for (let i = 0; i < 100 && !screen.queryByText('Blue wins'); i++)
      act(() => jest.advanceTimersByTime(50));
    expect(screen.getByText('Blue wins')).toBeOnTheScreen();
  };
  const hops = () =>
    screen.queryAllByTestId('win-hop', { includeHiddenElements: true });

  it("lights up the winner's pieces, then takes the copies away", async () => {
    await win();
    expect(hops()).toHaveLength(1);
    // In small steps, as the timer of each frame starts the next.
    for (let i = 0; i < 40; i++) act(() => jest.advanceTimersByTime(50));
    expect(hops()).toHaveLength(0);
    expect(screen.getByLabelText(/^Blue: winner/)).toBeOnTheScreen();
  });

  it('stays still under reduced motion', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    await win();
    expect(hops()).toHaveLength(0);
  });

  it('is not for a match a bot has won', async () => {
    await open({
      ...lastMoveState(),
      history: [
        { pieceId: 'P1', player: 1, at: { x: 19, y: 0 }, shape: [[1]] },
      ],
      players: buildPlayers(1).map((p) => ({
        ...p,
        active: false,
        remaining: p.id === 0 ? ['I5'] : [],
      })),
    });
    expect(screen.getByText('You came 4th')).toBeOnTheScreen();
    expect(hops()).toHaveLength(0);
  });
});

describe('for screen readers', () => {
  it('says what was played, but not the moves before', () => {
    const say = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
    say.mockClear(); // Jest's own mock, with the earlier tests' calls
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: lastMoveState() }));
    expect(say).not.toHaveBeenCalled();
    act(() =>
      dispatch({
        type: 'PLACE',
        pid: 0,
        pieceId: 'P1',
        shape: [[1]],
        at: { x: 0, y: 0 },
      }),
    );
    expect(say.mock.calls).toEqual([['Blue placed 1 square, top left.']]);
    say.mockRestore();
  });
});

describe('names on a shared device', () => {
  const names = ['Ama', 'Kofi', 'Esi', 'Yaw'];
  const named = (): GameState => ({
    ...lastMoveState(),
    players: buildPlayers(4, names),
  });

  it('are used for turns and plates, with the colour for screen readers', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: named() }));
    expect(screen.getByText('Ama’s turn')).toBeOnTheScreen();
    // The kind of match stays in view after the roll.
    expect(screen.getByText('4 players, one device')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Kofi, Yellow: 89/)).toBeOnTheScreen();
  });

  it('stay for sharing and the rematch', async () => {
    renderGame();
    const over = named();
    over.players = over.players.map((p) => ({
      ...p,
      active: false,
      remaining: p.id === 2 ? [] : ['I5'],
    }));
    act(() => dispatch({ type: 'HYDRATE', payload: over }));
    expect(screen.getByText('Esi wins')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Esi, Red: winner/)).toBeOnTheScreen();
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    fireEvent.press(screen.getByLabelText('Share result'));
    await act(async () => {});
    expect(share.mock.calls[0][0].message).toMatch(/^Esi wins at Bloktris!/);
    share.mockRestore();
    fireEvent.press(screen.getByText('Rematch'));
    await act(async () => {});
    expect(latest.meta?.rollPending).toBe(true);
    expect(latest.players.map((p) => p.name)).toEqual(names);
    expect(screen.getByText('Ama, your roll')).toBeOnTheScreen();
    expect(screen.getByText('4 players, one device')).toBeOnTheScreen();
  });
});

describe('HUD game over vs bots', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('tells the human they lost', () => {
    renderGame();
    // Finished: the human (seat 0) holds a piece, the bots hold none.
    const over: GameState = {
      ...lastMoveState(),
      players: buildPlayers(1).map((p) => ({
        ...p,
        active: false,
        remaining: p.id === 0 ? ['I5'] : [],
      })),
    };
    act(() => dispatch({ type: 'HYDRATE', payload: over }));
    expect(screen.getByText('You came 4th')).toBeOnTheScreen();
    expect(
      screen.getByText('20 points behind Yellow and Red and Green.'),
    ).toBeOnTheScreen();
  });

  it('starts the rematch at the level chosen there', async () => {
    renderGame();
    const over: GameState = {
      ...lastMoveState(),
      players: buildPlayers(1).map((p) => ({ ...p, active: false })),
    };
    act(() => dispatch({ type: 'HYDRATE', payload: over }));
    fireEvent.press(screen.getByLabelText('Hard bots'));
    fireEvent.press(screen.getByText('Rematch'));
    await act(async () => {});
    expect(latest.meta?.rollPending).toBe(true);
    expect(latest.meta?.botLevel).toBe('hard');
    setSetting('botLevel', 'normal');
  });
});

/** Fresh match past the dice roll; seat 0 is a bot and it is its turn. */
function botTurnState(): GameState {
  return {
    board: makeEmptyBoard(),
    players: buildPlayers(4).map((p) => ({ ...p, isBot: p.id === 0 })),
    current: 0,
    history: [],
    winnerIds: null,
    meta: { showedRollOnce: true },
  };
}

/** Fresh 4 hot-seat match past the dice roll; seat 0 (human) to move. */
function humanTurnState(): GameState {
  return { ...botTurnState(), players: buildPlayers(4) };
}

describe('HUD pass', () => {
  it('only passes after the player confirms', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: humanTurnState() }));

    fireEvent.press(screen.getByText('Pass'));
    expect(
      screen.getByText('Pass for the rest of the game?'),
    ).toBeOnTheScreen();
    expect(latest.players[0].active).toBe(true);

    // Changing your mind keeps you in the game.
    fireEvent.press(screen.getByText('Keep playing'));
    expect(screen.queryByText('Pass for the rest of the game?')).toBeNull();
    expect(latest.players[0].active).toBe(true);

    fireEvent.press(screen.getByText('Pass'));
    // The dialog's confirm button is the last "Pass" on screen.
    const passes = screen.getAllByText('Pass');
    fireEvent.press(passes[passes.length - 1]);
    expect(latest.players[0].active).toBe(false);
    expect(latest.current).toBe(1);
  });
});

describe('HUD bot turns', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('offers no Pass while a bot is playing', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: botTurnState() }));
    expect(screen.queryByText('Pass')).toBeNull();
  });

  it('says whose turn it is', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: botTurnState() }));
    expect(screen.getByText('Blue’s turn')).toBeOnTheScreen();
    expect(screen.getByText('You vs 3 Normal bots')).toBeOnTheScreen();
    act(() => jest.advanceTimersByTime(2000));
    expect(screen.queryByText('Blue’s turn')).toBeNull();
  });

  it('still plays when state changes while the bot is thinking', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: botTurnState() }));
    act(() => jest.advanceTimersByTime(300));

    // Any state change mid-think used to leave the bot locked forever.
    // (MARK_ROLL_SHOWN is a no-op re-mark here, but yields a new state.)
    act(() => dispatch({ type: 'MARK_ROLL_SHOWN' }));
    act(() => jest.advanceTimersByTime(2000));

    expect(latest.history).toHaveLength(1);
    expect(latest.history[0].player).toBe(0);
    expect(latest.current).toBe(1);
  });

  it('waits while the player reads the help', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: botTurnState() }));
    fireEvent.press(screen.getByLabelText('How to play'));
    act(() => jest.advanceTimersByTime(5000));
    expect(latest.history).toHaveLength(0);

    fireEvent.press(screen.getByLabelText('Close'));
    act(() => jest.advanceTimersByTime(2000));
    expect(latest.history).toHaveLength(1);
  });
});

describe('HUD game state at a glance', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows each player's status and the human's own pieces on a bot's turn", () => {
    renderGame();
    // Against bots, yellow (a bot) to move; the human (blue) has used P1.
    const state: GameState = {
      ...botTurnState(),
      players: buildPlayers(1).map((p) =>
        p.id === 0
          ? { ...p, hasPlayed: true, remaining: p.remaining.slice(1) }
          : p.id === 3
            ? { ...p, active: false }
            : p,
      ),
      current: 1,
    };
    state.board[0][0] = 0;
    act(() => dispatch({ type: 'HYDRATE', payload: state }));

    expect(
      screen.getByLabelText('Blue, you: 88 squares left'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Yellow, bot: 89 squares left, playing now'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Green, bot: out, 89 squares left'),
    ).toBeOnTheScreen();

    // The tray lists the human's 20 pieces, not the bot's 21.
    expect(screen.queryByLabelText('P1 piece, 1 square')).toBeNull();
    expect(screen.getByLabelText('I5 piece, 5 squares')).toBeOnTheScreen();
  });
});

describe('HUD touch placing', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('drags the piece lifted above the finger, then places it with a tap', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: humanTurnState() }));

    // On phones the pieces sit in a tray under the board.
    fireEvent.press(screen.getByLabelText('P1 piece, 1 square'));
    const input = screen.getByTestId('board-input');
    const style = [input.props.style].flat(Infinity) as { width?: number }[];
    const C = (style.find((s) => s?.width)?.width ?? 0) / 20;
    expect(C).toBeGreaterThan(0);
    const touch = (name: string, x: number, y: number) =>
      fireEvent(input, name, {
        nativeEvent: { locationX: x * C, locationY: y * C },
      });

    // Drag from mid-board up to the top-left corner: the monomino sits 1.5
    // cells above the finger, so a finger at row 1.5 puts it on row 0.
    touch('responderGrant', 0.5, 6);
    touch('responderMove', 0.5, 1.5);
    touch('responderRelease', 0.5, 1.5);
    expect(latest.history).toHaveLength(0); // a drag never places

    // A tap on the preview places it.
    touch('responderGrant', 0.5, 0.5);
    touch('responderRelease', 0.5, 0.5);
    expect(latest.history).toEqual([
      expect.objectContaining({ pieceId: 'P1', at: { x: 0, y: 0 } }),
    ]);
  });
});

describe('HUD lining up a piece', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('can be done while a bot plays, but not placed', () => {
    renderGame();
    const players = buildPlayers(1).map((p) => ({ ...p, isBot: p.id !== 1 }));
    act(() =>
      dispatch({ type: 'HYDRATE', payload: { ...botTurnState(), players } }),
    );
    fireEvent.press(screen.getByLabelText('I5 piece, 5 squares'));
    expect(screen.getByText('Ready for your next turn.')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Place'));
    expect(latest.history).toHaveLength(0);

    // The bot moves; the piece is still in hand, and now it can go down.
    act(() => jest.advanceTimersByTime(2000));
    expect(latest.current).toBe(1);
    fireEvent.press(screen.getByText('Place'));
    expect(latest.history[1]).toMatchObject({ player: 1, pieceId: 'I5' });
  });

  it('says so when a piece fits nowhere any more', () => {
    renderGame();
    const state = humanTurnState();
    // Blue is down in its corner, walled in but for one square.
    state.board[0][0] = 0;
    state.board[2][1] = state.board[1][2] = 1;
    state.board[2][2] = 1;
    state.players[0] = {
      ...state.players[0],
      hasPlayed: true,
      remaining: ['P1', 'I5'],
    };
    act(() => dispatch({ type: 'HYDRATE', payload: state }));
    fireEvent.press(screen.getByLabelText('I5 piece, 5 squares, fits nowhere'));
    expect(
      screen.getByText('That piece fits nowhere any more.'),
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('P1 piece, 1 square'));
    fireEvent.press(screen.getByText('Place'));
    expect(latest.history[0]).toMatchObject({ at: { x: 1, y: 1 } });
  });
});

describe('HUD how to play', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('opens by itself on the first game, then only from the Help button', async () => {
    await AsyncStorage.removeItem('bloktris.help.seen.v1');
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: humanTurnState() }));

    // First live match on this device: the rules show up.
    expect(await screen.findByText('How to play')).toBeOnTheScreen();
    expect(screen.getByText('1. Start in your corner')).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('How to play')).toBeNull();
    await act(async () => {}); // let the "seen" flag save
    expect(await AsyncStorage.getItem('bloktris.help.seen.v1')).toBe('1');

    // The Help button brings it back.
    fireEvent.press(screen.getByLabelText('How to play'));
    expect(screen.getByText('How to play')).toBeOnTheScreen();
  });

  it('stays closed once the player has seen it', async () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: humanTurnState() }));
    await act(async () => {});
    expect(screen.queryByText('How to play')).toBeNull();
  });
});

describe('HUD haptics', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(hapticPlace).mockClear();
    jest.mocked(hapticInvalid).mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('buzzes on an illegal spot and taps when a piece lands', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: humanTurnState() }));
    fireEvent.press(screen.getByLabelText('P1 piece, 1 square'));
    const input = screen.getByTestId('board-input');
    const style = [input.props.style].flat(Infinity) as { width?: number }[];
    const C = (style.find((s) => s?.width)?.width ?? 0) / 20;
    const touch = (name: string, x: number, y: number) =>
      fireEvent(input, name, {
        nativeEvent: { locationX: x * C, locationY: y * C },
      });

    // Move the monomino mid-board (not its corner), then tap it: illegal.
    touch('responderGrant', 5.5, 5.5);
    touch('responderRelease', 5.5, 5.5);
    touch('responderGrant', 5.5, 5.5);
    touch('responderRelease', 5.5, 5.5);
    expect(hapticInvalid).toHaveBeenCalledTimes(1);
    expect(hapticPlace).not.toHaveBeenCalled();

    // Into the corner, then tap it: placed.
    touch('responderGrant', 0.5, 0.5);
    touch('responderRelease', 0.5, 0.5);
    touch('responderGrant', 0.5, 0.5);
    touch('responderRelease', 0.5, 0.5);
    expect(hapticPlace).toHaveBeenCalledTimes(1);
    expect(latest.history).toHaveLength(1);
  });
});

describe('HUD settings', () => {
  it('has the settings during a match, apart from the help', () => {
    renderGame();
    act(() => dispatch({ type: 'HYDRATE', payload: humanTurnState() }));
    fireEvent.press(screen.getByLabelText('How to play'));
    expect(screen.queryByLabelText('Sound')).toBeNull();
    fireEvent.press(screen.getByLabelText('Close'));

    fireEvent.press(screen.getByLabelText('Settings'));
    expect(screen.getByLabelText('Sound')).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByLabelText('Sound')).toBeNull();
  });
});
