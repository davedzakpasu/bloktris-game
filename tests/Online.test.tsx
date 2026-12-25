import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Share } from 'react-native';
import { SITE_URL } from '../src/appInfo';
import type { SeatView } from '../src/online/protocol';
import { roomLink, type RoomView } from '../src/online/roomLink';
import { getSettings, setSetting } from '../src/settings';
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
