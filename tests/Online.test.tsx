import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Linking, Share } from 'react-native';
import App from '../App';
import { expo } from '../app.json';
import { SITE_URL } from '../src/appInfo';
import { forgetInvitation, inviteUrl } from '../src/online/invite';
import type { SeatView } from '../src/online/protocol';
import { roomLink, type RoomView } from '../src/online/roomLink';
import { clearMatch, saveMatch } from '../src/persist';
import { getSettings, setSetting } from '../src/settings';
import { initial, reducer } from '../src/state/reducer';
import { HomeScreen } from '../src/ui/home/HomeScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
const mockConfig = { ROOMS_URL: 'http://rooms.test' };
jest.mock('../src/online/config', () => ({
  get ROOMS_URL() {
    return mockConfig.ROOMS_URL;
  },
}));

let view: RoomView;
let notify = () => {};
const show = (next: RoomView) =>
  act(() => {
    view = next;
    notify();
  });
const person = (name: string, connected = true): SeatView => ({
  name,
  connected,
});
const room = (
  seats: (SeatView | null)[],
  over: Partial<Extract<RoomView, { at: 'room' }>> = {},
): RoomView => ({
  at: 'room',
  code: 'ACDEF',
  seat: 0,
  seats,
  host: 0,
  connected: true,
  match: null,
  ...over,
});

const renderHome = () =>
  render(
    <HomeScreen canResume={false} onResume={jest.fn()} onNewGame={jest.fn()} />,
  );
const disabled = (name: string) =>
  screen.getByLabelText(name).props.accessibilityState.disabled;

beforeEach(() => {
  mockConfig.ROOMS_URL = 'http://rooms.test';
  view = { at: 'door', busy: false };
  const link = roomLink as {
    -readonly [K in keyof typeof roomLink]: (typeof roomLink)[K];
  };
  link.getView = () => view;
  link.subscribe = (listener) => {
    notify = listener;
    return () => {};
  };
  jest.spyOn(roomLink, 'create').mockResolvedValue();
  jest.spyOn(roomLink, 'join').mockResolvedValue();
  jest.spyOn(roomLink, 'start').mockImplementation(() => {});
  jest.spyOn(roomLink, 'leave').mockImplementation(() => {});
  forgetInvitation();
  setSetting('onlineName', '');
  setSetting('botLevel', 'normal');
});
afterEach(() => jest.restoreAllMocks());

it('stays hidden while there is no server', () => {
  mockConfig.ROOMS_URL = '';
  renderHome();
  expect(screen.queryByText('Play online')).toBeNull();
});

describe('the door', () => {
  const open = () => {
    renderHome();
    fireEvent.press(screen.getByText('Play online'));
  };

  it('creates a room, and remembers the name', () => {
    open();
    fireEvent.changeText(screen.getByLabelText('Your name'), ' Ama ');
    fireEvent.press(screen.getByLabelText('Create a room'));
    expect(roomLink.create).toHaveBeenCalledWith('Ama');
    expect(getSettings().onlineName).toBe('Ama');
  });

  it('joins by code, however it is typed', () => {
    open();
    const code = screen.getByLabelText('Room code');
    fireEvent.changeText(code, 'acd');
    fireEvent.press(screen.getByLabelText('Join'));
    expect(screen.getByText(/has 5 letters/)).toBeOnTheScreen();
    expect(roomLink.join).not.toHaveBeenCalled();

    fireEvent.changeText(code, ' acd ef');
    expect(screen.queryByText(/has 5 letters/)).toBeNull();
    fireEvent.press(screen.getByLabelText('Join'));
    expect(roomLink.join).toHaveBeenCalledWith('ACDEF', '');
  });

  it('says what went wrong', () => {
    open();
    show({ at: 'door', busy: false, problem: 'no-room' });
    expect(screen.getByText(/doesn’t exist/)).toBeOnTheScreen();
    show({ at: 'door', busy: true });
    expect(disabled('One moment…')).toBe(true);
  });
});

describe('the lobby', () => {
  it('opens by itself, and invites by link and code', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    view = room([person('Ama'), null, null, null]);
    renderHome();
    expect(
      screen.getByText('The match can start once someone joins.'),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Start the match')).toBeNull();
    fireEvent.press(screen.getByLabelText('Invite'));
    await act(async () => {});
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toContain('ACDEF');
    expect(message).toContain(`${SITE_URL}/?room=ACDEF`);
  });

  it('lets the host start with bots in the free seats', () => {
    view = room([person('Ama'), person('Kofi'), null, null]);
    renderHome();
    expect(screen.getAllByText('Free, or a bot')).toHaveLength(2);
    fireEvent.press(screen.getAllByLabelText('Hard bots').pop()!);
    fireEvent.press(screen.getByLabelText('Start the match'));
    expect(roomLink.start).toHaveBeenCalledWith('hard');
  });

  it('has the others wait for the host', () => {
    view = room([person('Ama'), person('Kofi'), null, null], { seat: 1 });
    renderHome();
    expect(screen.getByText('Waiting for Ama to start.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Start the match')).toBeNull();
  });

  it('tells someone that they are the host now, and why', () => {
    const tookOverFrom = { seat: 0 as const, name: 'Ama' };
    const esi = person('Esi');
    view = room([person('Ama', false), person('Kofi'), esi, null], {
      seat: 1,
      host: 1,
      tookOverFrom,
    });
    renderHome();
    expect(
      screen.getByText(
        'Ama is away, so you’re the host now. Start when you’re ready.',
      ),
    ).toBeOnTheScreen();
    show(
      room([null, person('Kofi'), null, null], {
        seat: 1,
        host: 1,
        tookOverFrom,
      }),
    );
    expect(
      screen.getByText(
        'Ama has left, so you’re the host now. The match can start once someone joins.',
      ),
    ).toBeOnTheScreen();
  });

  it('doesn’t count people who are away, and says when it is cut off', () => {
    view = room([person('Ama'), person('Kofi', false), null, null]);
    renderHome();
    expect(screen.getByText('Away')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Start the match')).toBeNull();
    show(
      room([person('Ama'), person('Kofi'), null, null], { connected: false }),
    );
    expect(screen.getByText(/Connection lost/)).toBeOnTheScreen();
    expect(disabled('Start the match')).toBe(true);
  });

  it('asks before leaving, and ignores a tap outside', () => {
    view = room([person('Ama'), null, null, null]);
    renderHome();
    fireEvent(
      screen.getByTestId('modal-backdrop', { includeHiddenElements: true }),
      'responderRelease',
    );
    expect(roomLink.leave).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Leave the room'));
    fireEvent.press(screen.getByText('Stay'));
    expect(roomLink.leave).not.toHaveBeenCalled();
    expect(screen.getByText('Your room')).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('Leave the room'));
    fireEvent.press(screen.getByText('Leave'));
    expect(roomLink.leave).toHaveBeenCalled();
    expect(screen.queryByText('Your room')).toBeNull();
  });
});

describe('an invitation link', () => {
  let tap: (code: string) => void;
  /** The app, opened by this link if any. */
  const openApp = async (link: string | null = null) => {
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(link);
    const listen = jest.spyOn(Linking, 'addEventListener');
    render(<App />);
    await act(async () => {});
    const heard = listen.mock.calls.find(([type]) => type === 'url')![1];
    tap = (code) => act(() => heard({ url: inviteUrl(code) }));
  };

  it('is one that phones hand to the app', () => {
    const { host, path, scheme } = expo.android.intentFilters[0].data[0];
    expect(`${scheme}://${host}`).toBe(SITE_URL);
    expect(inviteUrl('ACDEF')).toBe(`${SITE_URL}${path}?room=ACDEF`);
  });

  it('opens the app at the door of the room', async () => {
    await openApp(`${SITE_URL}/?room=acdef`);
    expect(screen.getByText(/You’re invited to room/)).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('Join the room'));
    expect(roomLink.join).toHaveBeenCalledWith('ACDEF', '');
  });

  it('is nothing without a room', async () => {
    await openApp(`${SITE_URL}/`);
    expect(screen.queryByText(/You’re invited/)).toBeNull();
    expect(screen.getByText('Play online')).toBeOnTheScreen();
  });

  it('counts again after Android closed the app, only for a kept seat', async () => {
    await openApp(`${SITE_URL}/?room=ACDEF&again=1`);
    expect(screen.queryByText(/You’re invited/)).toBeNull();
    screen.unmount();

    await AsyncStorage.setItem(
      'bloktris.room.v1',
      JSON.stringify({ code: 'ACDEF', token: 'secret' }),
    );
    await openApp(`${SITE_URL}/?room=ACDEF&again=1`);
    await act(async () => {});
    expect(roomLink.join).toHaveBeenCalledWith('ACDEF', '');
    await AsyncStorage.removeItem('bloktris.room.v1');
  });

  it('opens nothing while there is no server', async () => {
    mockConfig.ROOMS_URL = '';
    await openApp(`${SITE_URL}/?room=ACDEF`);
    expect(screen.queryByText(/You’re invited/)).toBeNull();
  });

  it('works while the app runs, again and again', async () => {
    await openApp();
    fireEvent.press(screen.getByText('How to play'));
    tap('ACDEF');
    expect(screen.getByText('ACDEF')).toBeOnTheScreen();
    expect(screen.queryByText('Scoring')).toBeNull();
    tap('GHJKM');
    expect(screen.getByText('GHJKM')).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText(/You’re invited/)).toBeNull();
    tap('GHJKM');
    expect(screen.getByText('GHJKM')).toBeOnTheScreen();
  });

  it('comes before a match on this device, which can be resumed', async () => {
    // The match opens at once. No fake timers here: on Node 22, followed by
    // another test, they kept Jest from ever finishing this file.
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    let match = reducer(initial, { type: 'START', humans: 4, seed: 'a' });
    while (match.meta?.rollPending)
      match = reducer(match, { type: 'HUMAN_ROLL' });
    await saveMatch(reducer(match, { type: 'MARK_ROLL_SHOWN' }));
    await openApp();
    fireEvent.press(screen.getByText('Resume match'));
    expect(screen.queryByText('Play online')).toBeNull();
    tap('ACDEF');
    expect(screen.getByText(/You’re invited to room/)).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.getByText('Resume match')).toBeOnTheScreen();

    // A dice roll is given up.
    await act(async () => {}); // whether motion is reduced
    fireEvent.press(screen.getByText('Play vs 3 bots'));
    fireEvent.press(screen.getByText('New game'));
    expect(screen.getByText('Who goes first?')).toBeOnTheScreen();
    tap('GHJKM');
    expect(screen.getByText('GHJKM')).toBeOnTheScreen();
    expect(screen.getByText('Resume match')).toBeOnTheScreen();
    await clearMatch();
  });

  it('asks someone in another room first', async () => {
    view = room([person('Ama'), null, null, null]);
    await openApp();
    tap('ACDEF'); // the same room
    expect(screen.getByText('Your room')).toBeOnTheScreen();
    tap('GHJKM');
    expect(screen.getByText('Change rooms?')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Stay'));
    expect(screen.getByText('Your room')).toBeOnTheScreen();
    expect(roomLink.leave).not.toHaveBeenCalled();

    jest.mocked(roomLink.leave).mockImplementation(() => {
      view = { at: 'door', busy: false };
      notify();
    });
    tap('GHJKM');
    fireEvent.press(screen.getByText('Change'));
    expect(roomLink.leave).toHaveBeenCalled();
    expect(screen.getByText('GHJKM')).toBeOnTheScreen();
    expect(screen.getByLabelText('Join the room')).toBeOnTheScreen();
  });
});
