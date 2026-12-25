import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { botMove } from '../src/bots';
import { forgetInvitation, listenForInvitations } from '../src/online/invite';
import type { SeatView } from '../src/online/protocol';
import { roomLink, type RoomView } from '../src/online/roomLink';
import { loadMatch } from '../src/persist';
import { initial, reducer } from '../src/state/reducer';
import type { GameState, PlayerId } from '../src/types';
import { HUD } from '../src/ui/HUD';
import { OnlineMatch } from '../src/ui/online/OnlineMatch';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
type InRoom = Extract<RoomView, { at: 'room' }>;

let view: RoomView;
let notify = () => {};
const show = (next: RoomView) =>
  act(() => {
    view = next;
    notify();
  });
const update = (over: Partial<InRoom>) =>
  show({ ...(view as InRoom), ...over });
const says = (state: GameState, players = (view as InRoom).match!.players) =>
  update({ match: { state, players } });
const wait = (ms: number) => {
  for (let t = 0; t < ms; t += 100) act(() => jest.advanceTimersByTime(100));
};

const Ama: SeatView = { name: 'Ama', connected: true };
const Kofi: SeatView = { name: 'Kofi', connected: true };
const start = (seed: string): GameState => {
  const s = reducer(initial, {
    type: 'START',
    humans: [0, 1],
    seed,
    names: ['Ama', 'Kofi', '', ''],
  });
  return { ...s, meta: { ...s.meta, matchId: seed } };
};
const roll = (s: GameState) => reducer(s, { type: 'HUMAN_ROLL' });
/** Past the dice, with who each seat plays. */
function settled(seed: string) {
  let s = start(seed);
  while (s.meta?.rollPending) s = roll(s);
  const { order } = s.meta!;
  return {
    state: reducer(s, { type: 'MARK_ROLL_SHOWN' }),
    players: [0, 1, 2, 3].map((x) => order!.indexOf(x as PlayerId) as PlayerId),
  };
}
/** A seed without ties, where this seat comes first. */
function seedWhereFirst(seat: number) {
  for (let i = 0; ; i++) {
    const { state, players } = settled(`s${i}`);
    if (players[seat] === 0 && state.meta!.rolls!.every((r) => r.length === 1))
      return `s${i}`;
  }
}

const onExitHome = jest.fn();
const onGone = jest.fn();
/** This device is Kofi's, in seat 1; Ama is the host. */
async function open(match: InRoom['match'], over: Partial<InRoom> = {}) {
  view = {
    at: 'room',
    code: 'ACDEF',
    seat: 1,
    seats: [Ama, Kofi, null, null],
    host: 0,
    connected: true,
    match,
    ...over,
  };
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <OnlineMatch onGone={onGone}>
        <HUD onExitHome={onExitHome} />
      </OnlineMatch>
    </SafeAreaProvider>,
  );
  await act(async () => {}); // whether motion is reduced
}
const disabled = (name: string) =>
  screen.getByLabelText(name).props.accessibilityState.disabled;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await AsyncStorage.setItem('bloktris.help.seen.v1', '1');
  jest.useFakeTimers();
  const link = roomLink as {
    -readonly [K in keyof typeof roomLink]: (typeof roomLink)[K];
  };
  const listeners = new Set<() => void>();
  notify = () => listeners.forEach((l) => l());
  link.getView = () => view;
  link.subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  for (const does of ['roll', 'place', 'skip'] as const)
    jest.spyOn(roomLink, does).mockReturnValue(true);
  jest.spyOn(roomLink, 'start').mockImplementation(() => {});
  jest.spyOn(roomLink, 'leave').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('the dice', () => {
  it('are thrown by each player on their own device', async () => {
    const seed = seedWhereFirst(1);
    const first = start(seed);
    await open({ state: first, players: [0, 1, 2, 3] });
    expect(screen.getByText('2 online, 2 Normal bots')).toBeOnTheScreen();
    expect(screen.getByText('Ama rolls next')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Roll the die')).toBeNull();
    expect(screen.getByText('Leave the match')).toBeOnTheScreen();

    const second = roll(first);
    says(second);
    wait(100);
    expect(screen.getByText('Ama rolls…')).toBeOnTheScreen();
    wait(4000);
    expect(screen.getByText('Roll for your turn')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Roll the die'));
    expect(roomLink.roll).toHaveBeenCalledTimes(1);
    // The die waits for the server.
    expect(screen.getByText('Roll for your turn')).toBeOnTheScreen();

    const { state, players } = settled(seed);
    says(state, players);
    wait(5000);
    expect(screen.getByText('You go first, as Blue')).toBeOnTheScreen();
    expect(screen.getByText(/starts in a moment/)).toBeOnTheScreen();
    // The match doesn't wait for a tap.
    wait(7000);
    expect(screen.getByText('Your turn')).toBeOnTheScreen();
  });

  it('catch up after coming back', async () => {
    const seed = seedWhereFirst(0);
    await open({ state: roll(start(seed)), players: [0, 1, 2, 3] });
    wait(4000);
    expect(screen.getByLabelText(/^Ama, rolled \d$/)).toBeOnTheScreen();
    expect(screen.getByText('Roll for your turn')).toBeOnTheScreen();
  });
});

describe('playing', () => {
  it('sends a move and shows it at once, and never saves the match', async () => {
    const match = settled(seedWhereFirst(1));
    await open(match);
    fireEvent.press(screen.getByLabelText('P1 piece, 1 square'));
    fireEvent.press(screen.getByText('Place'));
    expect(roomLink.place).toHaveBeenCalledWith('P1', [[1]], { x: 0, y: 0 });
    expect(screen.getByLabelText(/^Kofi, Blue, you: 88/)).toBeOnTheScreen();
    expect(screen.queryByText('Your turn')).toBeNull();
    jest.useRealTimers();
    expect(await loadMatch()).toBeNull();
  });

  it('plays nothing itself: the others’ moves come from the server', async () => {
    const match = settled(seedWhereFirst(0));
    await open(match);
    expect(screen.getByText('Ama’s turn')).toBeOnTheScreen();
    wait(5000);
    expect(screen.getByLabelText(/^Ama, Blue: 89/)).toBeOnTheScreen();
    const next = reducer(match.state, {
      type: 'PLACE',
      pid: 0,
      ...botMove(match.state, 0)!,
    });
    says(next);
    wait(1000);
    expect(screen.queryByLabelText(/^Ama, Blue: 89/)).toBeNull();
  });

  it('waits while the connection is lost', async () => {
    await open(settled(seedWhereFirst(1)));
    fireEvent.press(screen.getByLabelText('P1 piece, 1 square'));
    update({ connected: false });
    expect(screen.getByText(/Connection lost/)).toBeOnTheScreen();
    expect(disabled('Place')).toBe(true);
    update({ connected: true });
    expect(disabled('Place')).toBe(false);
  });

  it('says who is away, and when a bot plays for them', async () => {
    const match = settled(seedWhereFirst(0));
    await open(match);
    update({ seats: [{ ...Ama, connected: false }, Kofi, null, null] });
    expect(screen.getByText(/^Ama is away. A bot/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Ama, Blue, away/)).toBeOnTheScreen();
    expect(screen.getByText('Away')).toBeOnTheScreen();
    says({
      ...match.state,
      players: match.state.players.map((p) =>
        p.id === 0 ? { ...p, isBot: true } : p,
      ),
    });
    expect(screen.queryByText(/is away/)).toBeNull();
    expect(screen.getByLabelText(/^Ama, Blue, bot/)).toBeOnTheScreen();
    expect(screen.getByText('You and 3 Normal bots')).toBeOnTheScreen();
  });

  it('asks before leaving for good', async () => {
    await open(settled(seedWhereFirst(0)));
    fireEvent.press(screen.getByLabelText('Leave game'));
    expect(screen.getByText(/A bot plays on for you/)).toBeOnTheScreen();
    expect(roomLink.leave).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Leave match'));
    wait(100);
    expect(roomLink.leave).toHaveBeenCalled();
    show({ at: 'door', busy: false });
    expect(onGone).toHaveBeenCalled();
  });
});

describe('a link to another room', () => {
  const tap = (code: string) => {
    const listen = jest.spyOn(Linking, 'addEventListener');
    listenForInvitations();
    const [, heard] = listen.mock.calls[0];
    act(() => heard({ url: `https://bloktris.expo.app/?room=${code}` }));
  };
  afterEach(() => act(forgetInvitation));

  it('asks before the match is left for it', async () => {
    await open(settled(seedWhereFirst(1)));
    tap('GHJKM');
    expect(screen.getByText(/invited to room GHJKM/)).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Stay'));
    expect(screen.queryByText('Leave this match?')).toBeNull();
    expect(roomLink.leave).not.toHaveBeenCalled();
    tap('GHJKM');
    fireEvent.press(screen.getByText('Leave match'));
    wait(100);
    expect(roomLink.leave).toHaveBeenCalled();
  });

  it('changes nothing when it is this room', async () => {
    await open(settled(seedWhereFirst(1)));
    tap('ACDEF');
    expect(screen.queryByText('Leave this match?')).toBeNull();
  });
});

describe('the end', () => {
  const over = () => {
    const match = settled(seedWhereFirst(1));
    let { state } = match;
    while (!state.winnerIds)
      state = reducer(state, { type: 'SKIP', pid: state.current });
    return { ...match, state };
  };

  it('has the others wait for the host', async () => {
    await open(over());
    expect(screen.getByText(/Ama can start a rematch/)).toBeOnTheScreen();
    expect(screen.queryByText('Rematch')).toBeNull();
    expect(screen.getAllByLabelText('Back to the room')).toHaveLength(2);
    fireEvent.press(screen.getByText('Back to the room'));
    expect(onExitHome).toHaveBeenCalled();
    expect(roomLink.leave).not.toHaveBeenCalled();
  });

  it('counts the player, even if a bot ended the match for them', async () => {
    const { state, players } = over();
    const kofi = players[1];
    await open({
      players,
      state: {
        ...state,
        players: state.players.map((p) =>
          p.id === kofi ? { ...p, isBot: true } : p,
        ),
      },
    });
    expect(screen.getByText('2 online, 2 Normal bots')).toBeOnTheScreen();
  });

  it('tells someone who became the host during the match', async () => {
    const Esi: SeatView = { name: 'Esi', connected: true };
    await open(over(), {
      host: 1,
      seats: [null, Kofi, Esi, null],
      tookOverFrom: { seat: 0, name: 'Ama' },
    });
    expect(screen.getByText(/You’re the host now/)).toBeOnTheScreen();
    expect(disabled('Rematch')).toBe(false);
  });

  it('lets the host start another match, with someone there', async () => {
    await open(over(), { host: 1, seats: [null, Kofi, null, null] });
    expect(disabled('Rematch')).toBe(true);
    update({ seats: [Ama, Kofi, null, null] });
    fireEvent.press(screen.getByText('Rematch'));
    expect(roomLink.start).toHaveBeenCalledWith('normal');
    // It opens by itself, over the last one.
    const seed = seedWhereFirst(0);
    says(start(seed), [0, 1, 2, 3]);
    expect(screen.getByText('Ama rolls next')).toBeOnTheScreen();
  });
});
