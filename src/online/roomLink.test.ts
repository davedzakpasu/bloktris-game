import AsyncStorage from '@react-native-async-storage/async-storage';
import { CLOSE, PING, PING_MS, PONG, type ServerMessage } from './protocol';
import { RoomLink } from './roomLink';

/** The server's end, by hand. */
class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  static get last() {
    return FakeSocket.all[FakeSocket.all.length - 1];
  }
  readyState = 0;
  sent: { type: string; token?: string; name?: string }[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: (e: { code: number }) => void;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  pings = 0;
  send(text: string) {
    if (text === PING) {
      this.pings++;
      return;
    }
    this.sent.push(JSON.parse(text));
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  says(msg: ServerMessage) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  ends(code: number) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const realSocket = globalThis.WebSocket;
const realFetch = globalThis.fetch;
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, 'debug').mockImplementation(() => {});
  FakeSocket.all = [];
  globalThis.WebSocket = FakeSocket as never;
  await AsyncStorage.clear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  globalThis.WebSocket = realSocket;
  globalThis.fetch = realFetch;
});

async function joined() {
  const link = new RoomLink();
  void link.join('ACDEF', 'Ama');
  await settle();
  FakeSocket.last.open();
  FakeSocket.last.says({
    type: 'welcome',
    code: 'ACDEF',
    seat: 1,
    token: 'secret',
  });
  return link;
}

describe('getting into a room', () => {
  it('opens one, then joins it', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ code: 'ACDEF' }),
    });
    const link = new RoomLink();
    void link.create('Ama');
    expect(link.getView()).toEqual({ at: 'door', busy: true });
    await settle();
    expect(FakeSocket.last.url).toMatch(/^ws.*\/rooms\/ACDEF\/ws$/);
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0]).toMatchObject({
      type: 'join',
      name: 'Ama',
    });
  });

  it('says so when the server can’t be reached', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('no'));
    const link = new RoomLink();
    await link.create('');
    expect(link.getView()).toEqual({
      at: 'door',
      busy: false,
      problem: 'offline',
    });
  });

  it('says so when too many rooms were opened', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 429 });
    const link = new RoomLink();
    await link.create('');
    expect(link.getView()).toMatchObject({ at: 'door', problem: 'too-many' });
  });

  it('gives up on a room that never answers', async () => {
    const link = new RoomLink();
    void link.join('ACDEF', '');
    await settle();
    FakeSocket.last.open();
    jest.advanceTimersByTime(10_000);
    expect(link.getView()).toMatchObject({ problem: 'offline' });
  });

  it.each([
    [CLOSE.noRoom, 'no-room'],
    [CLOSE.full, 'full'],
    [CLOSE.started, 'started'],
    [CLOSE.oldVersion, 'old-version'],
    [CLOSE.tooMany, 'too-many'],
  ])('tells why it was turned away (%i)', async (code, problem) => {
    const link = new RoomLink();
    void link.join('ACDEF', '');
    await settle();
    FakeSocket.last.open();
    FakeSocket.last.ends(code);
    expect(link.getView()).toEqual({ at: 'door', busy: false, problem });
    jest.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('forgets an answer that comes after the player has left', async () => {
    let answer: (res: unknown) => void = () => {};
    globalThis.fetch = jest.fn(
      () => new Promise((resolve) => (answer = resolve)),
    ) as never;
    const link = new RoomLink();
    void link.create('');
    link.leave();
    answer({ ok: true, json: async () => ({ code: 'ACDEF' }) });
    await settle();
    expect(FakeSocket.all).toHaveLength(0);
    expect(link.getView()).toEqual({ at: 'door', busy: false });
  });
});

describe('in a room', () => {
  it('comes back to its seat when the connection drops', async () => {
    const link = await joined();
    FakeSocket.last.ends(1006);
    expect(link.getView()).toMatchObject({ at: 'room', connected: false });
    jest.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(2);
    // Still no network: it goes on trying.
    FakeSocket.last.ends(1006);
    jest.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(3);
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0].token).toBe('secret');
  });

  it('never waits long between attempts, however long it is offline', async () => {
    await joined();
    for (let i = 0; i < 20; i++) {
      const before = FakeSocket.all.length;
      FakeSocket.last.ends(1006);
      jest.advanceTimersByTime(2000);
      expect(FakeSocket.all).toHaveLength(before + 1);
    }
  });

  it('tries at once when the app is in front again', async () => {
    const link = await joined();
    link.wake(); // nothing to do
    expect(FakeSocket.all).toHaveLength(1);
    FakeSocket.last.ends(1006);
    link.wake();
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('notices a connection that has died without a word', async () => {
    const link = await joined();
    const socket = FakeSocket.last;
    jest.advanceTimersByTime(PING_MS);
    expect(socket.pings).toBe(1);
    socket.onmessage?.({ data: PONG });
    jest.advanceTimersByTime(PING_MS);
    expect(socket.pings).toBe(2);
    expect(link.getView()).toMatchObject({ connected: true });
    // No answer this time.
    jest.advanceTimersByTime(5000);
    expect(link.getView()).toMatchObject({ at: 'room', connected: false });
    jest.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('notices it sooner when the player makes a move', async () => {
    const link = await joined();
    const socket = FakeSocket.last;
    link.roll();
    expect(socket.pings).toBe(1);
    // Trying again doesn't put it off.
    jest.advanceTimersByTime(3000);
    link.roll();
    jest.advanceTimersByTime(1999);
    expect(link.getView()).toMatchObject({ connected: true });
    jest.advanceTimersByTime(1);
    expect(link.getView()).toMatchObject({ at: 'room', connected: false });
  });

  it('keeps its seat, but calms down, when told it tries too often', async () => {
    const link = await joined();
    FakeSocket.last.ends(1006);
    jest.advanceTimersByTime(500);
    FakeSocket.last.ends(CLOSE.tooMany);
    expect(link.getView()).toMatchObject({ at: 'room', connected: false });
    jest.advanceTimersByTime(9999);
    expect(FakeSocket.all).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(3);
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0].token).toBe('secret');
  });

  it('can still take its seat back after being turned away for a while', async () => {
    await joined();
    const again = new RoomLink();
    void again.join('ACDEF', '');
    await settle();
    FakeSocket.last.open();
    FakeSocket.last.ends(CLOSE.tooMany);
    await settle();
    expect(again.getView()).toMatchObject({ problem: 'too-many' });
    expect(await AsyncStorage.getItem('bloktris.room.v1')).toContain('secret');
  });

  it('keeps saying it is there, however much the room has to say', async () => {
    await joined();
    const socket = FakeSocket.last;
    // Pings are all the server goes by: a busy match must not silence them.
    for (let i = 0; i < 20; i++) {
      jest.advanceTimersByTime(PING_MS / 4);
      socket.says({ type: 'room', seats: [null, null, null, null], host: 1 });
    }
    expect(socket.pings).toBe(5);
  });

  it('remembers whom the player took over from as host', async () => {
    const link = await joined(); // in seat 1
    const people = (ama: boolean | null, host: 0 | 1) =>
      FakeSocket.last.says({
        type: 'room',
        seats: [
          ama === null ? null : { name: 'Ama', connected: ama },
          { name: 'Kofi', connected: true },
          null,
          null,
        ],
        host,
      });
    const from = () => {
      const view = link.getView();
      return view.at === 'room' ? view.tookOverFrom : null;
    };
    people(true, 0);
    expect(from()).toBeUndefined();
    people(false, 1);
    expect(from()).toEqual({ seat: 0, name: 'Ama' });
    people(null, 1); // still so, now that she has left
    expect(from()).toEqual({ seat: 0, name: 'Ama' });
    people(true, 0);
    expect(from()).toBeUndefined();
    people(false, 1);
    link.start('normal');
    expect(from()).toBeUndefined();
  });

  it('doesn’t take the first host for a new one', async () => {
    const link = await joined();
    FakeSocket.last.says({
      type: 'room',
      seats: [null, { name: 'Kofi', connected: true }, null, null],
      host: 1,
    });
    expect(link.getView()).toMatchObject({ host: 1, tookOverFrom: undefined });
  });

  it('says whether a move could be sent', async () => {
    const link = await joined();
    expect(link.place('P1', [[1]], { x: 0, y: 0 })).toBe(true);
    expect(FakeSocket.last.sent[1]).toMatchObject({ type: 'place' });
    FakeSocket.last.ends(1006);
    expect(link.skip()).toBe(false);
  });

  it('takes the seat back after a restart, in that room only', async () => {
    await joined();
    const again = new RoomLink();
    void again.join('ACDEF', '');
    await settle();
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0].token).toBe('secret');
    void again.join('GHJKM', '');
    await settle();
    FakeSocket.last.open();
    expect(FakeSocket.last.sent[0].token).toBeUndefined();
  });

  it('keeps its seat when another room turns it away', async () => {
    const link = await joined();
    void link.join('GHJKM', '');
    await settle();
    FakeSocket.last.open();
    FakeSocket.last.ends(CLOSE.noRoom);
    await settle();
    expect(await AsyncStorage.getItem('bloktris.room.v1')).toContain('secret');
  });

  it('doesn’t fight over a seat opened somewhere else', async () => {
    const link = await joined();
    FakeSocket.last.ends(CLOSE.replaced);
    jest.advanceTimersByTime(60_000);
    expect(link.getView()).toMatchObject({ problem: 'replaced' });
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('gives the seat up on leaving', async () => {
    const link = await joined();
    const socket = FakeSocket.last;
    link.leave();
    expect(socket.sent[1]).toEqual({ type: 'leave' });
    expect(link.getView()).toEqual({ at: 'door', busy: false });
    await settle();
    expect(await AsyncStorage.getItem('bloktris.room.v1')).toBeNull();
  });
});
