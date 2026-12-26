import type { BotLevel, Coord, GameState, PlayerId, Shape } from '../types';
import { ROOMS_URL } from './config';
import {
  CLOSE,
  PING,
  PING_MS,
  PONG,
  PROTOCOL_VERSION,
  type ClientMessage,
  type Seat,
  type SeatView,
  type ServerMessage,
} from './protocol';
import { loadSeat, saveSeat } from './savedSeat';

export type Problem =
  | 'offline'
  /** New rooms, or attempts to join one, from this network. */
  | 'too-many'
  | 'no-room'
  | 'full'
  | 'started'
  | 'old-version'
  | 'replaced';

export type RoomView =
  /** Not in a room: `busy` while getting into one. */
  | { at: 'door'; busy: boolean; problem?: Problem }
  | {
      at: 'room';
      code: string;
      /** The player's own seat. */
      seat: Seat;
      seats: (SeatView | null)[];
      host: Seat | null;
      /** Who was the host before the player became it, until they have started
       *  a match: nobody else tells them. */
      tookOverFrom?: { seat: Seat; name: string };
      /** False while the connection is lost; it is being tried again. */
      connected: boolean;
      /** The match and who each seat plays, as of the last message. */
      match: { state: GameState; players: PlayerId[] } | null;
    };

const DOOR: RoomView = { at: 'door', busy: false };

/** Longer than a phone on a slow network needs. */
const PATIENCE_MS = 10_000;
/** No answer to a ping for this long: the connection is dead. */
const PONG_MS = 5000;
/** Between attempts to come back. They stay close together: a match is waiting,
 *  and the player sees at once that the network is back. */
const RETRY_MS = [500, 1000, 2000];
/** The same, when the server asks for fewer of them. */
const CALM_MS = 10_000;

const REASONS: Record<number, Problem> = {
  [CLOSE.replaced]: 'replaced',
  [CLOSE.oldVersion]: 'old-version',
  [CLOSE.full]: 'full',
  [CLOSE.noRoom]: 'no-room',
  [CLOSE.started]: 'started',
  [CLOSE.tooMany]: 'too-many',
};

/**
 * The player's connection to a room. It outlives any screen, and comes back by
 * itself to the same seat when the network drops (on phones, that is each time
 * the player leaves the app to send the invitation).
 */
export class RoomLink {
  private view: RoomView = DOOR;
  private listeners = new Set<() => void>();
  private ws: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The next ping. */
  private beat: ReturnType<typeof setTimeout> | undefined;
  /** The end of the wait for its answer. */
  private deadline: ReturnType<typeof setTimeout> | undefined;
  private tries = 0;
  /** Changes when the player does something else: older answers are late. */
  private visit = 0;
  private name = '';
  private token: string | undefined;

  readonly getView = () => this.view;

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Opens a new room and takes the first seat. */
  async create(name: string) {
    const visit = this.enter(name);
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), PATIENCE_MS);
    try {
      const res = await fetch(`${ROOMS_URL}/rooms`, {
        method: 'POST',
        signal: giveUp.signal,
      });
      if (res.status === 429) {
        if (visit === this.visit) this.toDoor('too-many');
        return;
      }
      if (!res.ok) throw new Error(`status ${res.status}`);
      const { code } = (await res.json()) as { code: string };
      if (visit === this.visit) this.connect(code);
    } catch (e) {
      console.debug('[online] no room:', e);
      if (visit === this.visit) this.toDoor('offline');
    } finally {
      clearTimeout(timer);
    }
  }

  /** Joins a room, in the seat the player had there if any. */
  async join(code: string, name: string) {
    const visit = this.enter(name);
    const saved = await loadSeat();
    if (visit !== this.visit) return;
    this.token = saved?.code === code ? saved.token : undefined;
    this.connect(code);
  }

  /** Host only: bots of this level take the free seats. */
  start(botLevel: BotLevel) {
    if (this.send({ type: 'start', botLevel }) && this.view.at === 'room')
      this.show({ ...this.view, tookOverFrom: undefined });
  }

  /** The player's part in a match; false when it can't be sent now. */
  roll() {
    return this.act({ type: 'roll' });
  }
  place(pieceId: string, shape: Shape, at: Coord) {
    return this.act({ type: 'place', pieceId, shape, at });
  }
  skip() {
    return this.act({ type: 'skip' });
  }

  /** Gives the seat up, or stops getting into a room. */
  leave() {
    this.send({ type: 'leave' });
    if (this.view.at === 'room') void saveSeat(null);
    this.toDoor();
  }

  /** The app is in front again: no need to wait for the next attempt, and the
   *  connection may have died meanwhile. */
  wake() {
    if (this.view.at !== 'room') return;
    if (!this.ws) {
      this.tries = 0;
      this.connect(this.view.code);
    } else if (this.view.connected) this.ping();
  }

  private show(view: RoomView) {
    this.view = view;
    this.listeners.forEach((notify) => notify());
  }

  private enter(name: string) {
    this.hangUp();
    this.name = name;
    this.token = undefined;
    this.tries = 0;
    this.show({ at: 'door', busy: true });
    return ++this.visit;
  }

  private toDoor(problem?: Problem) {
    this.hangUp();
    this.visit++;
    this.show(problem ? { at: 'door', busy: false, problem } : DOOR);
  }

  private hangUp() {
    clearTimeout(this.timer);
    clearTimeout(this.beat);
    clearTimeout(this.deadline);
    this.beat = undefined;
    this.deadline = undefined;
    const { ws } = this;
    this.ws = null; // first, so that its last events are ignored
    ws?.close();
  }

  private send(msg: ClientMessage) {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  /** With a ping, so that a dead connection shows at once, not at the next one:
   *  the player is waiting to see their move accepted. */
  private act(msg: ClientMessage) {
    if (!this.send(msg)) return false;
    this.ping();
    return true;
  }

  private ping() {
    clearTimeout(this.beat);
    this.beat = setTimeout(() => this.ping(), PING_MS);
    // An earlier ping still waiting for its answer keeps its own deadline.
    this.deadline ??= setTimeout(() => this.lost(), PONG_MS);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(PING);
  }

  /** Something came through: all is well. The next ping is due all the same, as
   *  the server knows by nothing else that the player is still there. */
  private heard() {
    clearTimeout(this.deadline);
    this.deadline = undefined;
    this.beat ??= setTimeout(() => this.ping(), PING_MS);
  }

  private connect(code: string) {
    this.hangUp();
    const ws = new WebSocket(
      `${ROOMS_URL.replace(/^http/, 'ws')}/rooms/${code}/ws`,
    );
    this.ws = ws;
    const { name, token } = this;
    ws.onopen = () => {
      if (ws === this.ws)
        this.send({ type: 'join', v: PROTOCOL_VERSION, name, token });
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.heard();
      if (e.data !== PONG) this.receive(JSON.parse(e.data as string));
    };
    ws.onclose = (e) => {
      if (ws === this.ws) this.lost(e.code);
    };
    // No word from the room is as good as no connection.
    this.timer = setTimeout(() => this.lost(), PATIENCE_MS);
  }

  private receive(msg: ServerMessage) {
    switch (msg.type) {
      case 'welcome': {
        clearTimeout(this.timer);
        this.tries = 0;
        this.token = msg.token;
        void saveSeat({ code: msg.code, token: msg.token });
        const before = this.view.at === 'room' ? this.view : null;
        this.show({
          at: 'room',
          code: msg.code,
          seat: msg.seat,
          seats: before?.seats ?? [null, null, null, null],
          host: before?.host ?? null,
          tookOverFrom: before?.tookOverFrom,
          match: before?.match ?? null,
          connected: true,
        });
        return;
      }
      case 'room':
        if (this.view.at === 'room') {
          const { seat, seats, host, tookOverFrom } = this.view;
          const before = host !== null && host !== seat ? seats[host] : null;
          this.show({
            ...this.view,
            seats: msg.seats,
            host: msg.host,
            tookOverFrom:
              msg.host !== seat
                ? undefined
                : before
                  ? { seat: host!, name: before.name }
                  : tookOverFrom,
          });
        }
        return;
      case 'game':
        if (this.view.at === 'room') {
          const { state, players } = msg;
          this.show({ ...this.view, match: { state, players } });
        }
        return;
      case 'error':
        // Those that end the visit come again as the reason of the close.
        console.debug('[online] refused:', msg.code);
        // A move that was already shown has to be taken back: here is the
        // match again, as it is.
        if (this.view.at === 'room' && this.view.match)
          this.show({ ...this.view, match: { ...this.view.match } });
    }
  }

  private lost(closeCode?: number) {
    const problem = closeCode === undefined ? undefined : REASONS[closeCode];
    const tooMany = problem === 'too-many';
    if (this.view.at === 'door' || (problem && !tooMany)) {
      // Forgets the seat that is lost, not one kept in another room, nor one
      // that another tab or device has now, or that is only refused for now.
      if (problem && problem !== 'replaced' && !tooMany && this.token)
        void saveSeat(null);
      this.toDoor(problem ?? 'offline');
      return;
    }
    this.hangUp();
    const { code } = this.view;
    if (this.view.connected) this.show({ ...this.view, connected: false });
    const wait = tooMany
      ? CALM_MS
      : RETRY_MS[Math.min(this.tries++, RETRY_MS.length - 1)];
    this.timer = setTimeout(() => this.connect(code), wait);
  }
}

/** The app's one connection. */
export const roomLink = new RoomLink();
