import { DurableObject } from 'cloudflare:workers';
import { botMove } from '../../src/bots';
import { cleanName, defaultName } from '../../src/names';
import {
  CLOSE,
  MIN_PEOPLE,
  PROTOCOL_VERSION,
  readClientMessage,
  type ClientMessage,
  type ErrorCode,
  type Seat,
  type ServerMessage,
} from '../../src/online/protocol';
import { initial, inPreGame, reducer } from '../../src/state/reducer';
import type { BotLevel, GameState, PlayerId } from '../../src/types';

/** A room nobody has used for this long is deleted. */
export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

const SEATS: Seat[] = [0, 1, 2, 3];

type Guest = { token: string; name: string };

/** All there is to a room, saved after each change: a sleeping room keeps its
 *  connections but nothing in memory. */
type RoomData = {
  code: string;
  /** By `Seat`; during a match, bots play the empty ones. */
  guests: (Guest | null)[];
  game: GameState | null;
  /** Who each seat plays as in `game.players`. */
  players: PlayerId[];
  lastUsed: number;
};

/** Kept with each connection through sleep; null until it has joined. */
type Attachment = { seat: Seat } | null;

export class Room extends DurableObject<Env> {
  private room: RoomData | null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = ctx.storage.kv.get<RoomData>('room') ?? null;
  }

  /** Opens the room; false if its code is taken. */
  async create(code: string): Promise<boolean> {
    if (this.room) return false;
    this.save({
      code,
      guests: SEATS.map(() => null),
      game: null,
      players: [...SEATS],
      lastUsed: 0,
    });
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    return true;
  }

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    // Said over the socket, as browsers don't tell why one failed to open.
    if (!this.room) this.turnAway(server, 'no-room', CLOSE.noRoom);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Looks once a day at most, so that using a room doesn't move the alarm. */
  async alarm() {
    const until = (this.room?.lastUsed ?? 0) + ROOM_TTL_MS;
    if (until > Date.now()) {
      await this.ctx.storage.setAlarm(until);
      return;
    }
    this.room = null;
    for (const ws of this.ctx.getWebSockets()) {
      this.turnAway(ws, 'no-room', CLOSE.noRoom);
    }
    await this.ctx.storage.deleteAll();
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const { room } = this;
    if (!room) return this.turnAway(ws, 'no-room', CLOSE.noRoom);
    const msg = readClientMessage(raw);
    if (!msg) return this.refuse(ws, 'bad-message');

    const seat = seatOf(ws);
    if (msg.type === 'join') {
      if (seat !== null) return this.refuse(ws, 'bad-message');
      return this.join(room, ws, msg);
    }
    if (seat === null) return this.refuse(ws, 'not-joined');

    switch (msg.type) {
      case 'start':
        return this.start(room, ws, seat, msg.botLevel);
      case 'leave':
        return this.leave(room, ws, seat);
      default:
        return this.play(room, ws, seat, msg);
    }
  }

  async webSocketClose(ws: WebSocket) {
    this.gone(ws);
  }

  async webSocketError(ws: WebSocket) {
    this.gone(ws);
  }

  /** ---------- What players ask for ---------- */

  private join(
    room: RoomData,
    ws: WebSocket,
    { v, name, token }: Extract<ClientMessage, { type: 'join' }>,
  ) {
    if (v !== PROTOCOL_VERSION) {
      return this.turnAway(ws, 'old-version', CLOSE.oldVersion);
    }
    const back = SEATS.find((s) => token && room.guests[s]?.token === token);
    const seat = back ?? this.freeSeat(room);
    if (seat === undefined) {
      return isPlaying(room)
        ? this.turnAway(ws, 'started', CLOSE.started)
        : this.turnAway(ws, 'full', CLOSE.full);
    }

    if (back !== undefined) {
      // One connection per seat: the newest, as the old one may be dead.
      for (const old of this.at(seat)) {
        old.serializeAttachment(null);
        old.close(CLOSE.replaced, 'replaced');
      }
    }
    const guest =
      back === undefined
        ? { token: crypto.randomUUID(), name: cleanName(name) }
        : room.guests[back]!;
    ws.serializeAttachment({ seat } satisfies Attachment);
    this.save({ ...room, guests: room.guests.with(seat, guest) });

    send(ws, { type: 'welcome', code: room.code, seat, token: guest.token });
    this.tellRoom();
    if (room.game) send(ws, gameMessage(room.game, room.players));
  }

  /** An empty seat or, between matches, that of someone who has gone. */
  private freeSeat(room: RoomData): Seat | undefined {
    if (isPlaying(room)) return undefined;
    return (
      SEATS.find((s) => !room.guests[s]) ??
      SEATS.find((s) => !this.at(s).length)
    );
  }

  /** Bots take the free seats, and those of people who aren't there. */
  private start(
    room: RoomData,
    ws: WebSocket,
    seat: Seat,
    botLevel?: BotLevel,
  ) {
    if (seat !== this.host(room)) return this.refuse(ws, 'not-host');
    const here = SEATS.filter((s) => this.at(s).length);
    if (isPlaying(room) || here.length < MIN_PEOPLE) {
      return this.refuse(ws, 'not-ready');
    }
    const guests = room.guests.map((g, s) =>
      here.includes(s as Seat) ? g : null,
    );
    const game = reducer(initial, {
      type: 'START',
      humans: here,
      botLevel,
      seed: crypto.randomUUID(),
      names: guests.map((g) => g?.name ?? ''),
    });
    // Until the dice have settled the order, seat n is player n.
    this.update({ ...room, guests }, game, [...SEATS]);
    this.tellRoom();
  }

  private play(
    room: RoomData,
    ws: WebSocket,
    seat: Seat,
    msg: Extract<ClientMessage, { type: 'roll' | 'place' | 'skip' }>,
  ) {
    if (!room.game || !isPlaying(room)) return this.refuse(ws, 'no-match');
    const { game } = room;
    const pid = room.players[seat];

    if (msg.type === 'roll') {
      if (game.meta?.rollQueue?.[0] !== pid) {
        return this.refuse(ws, 'not-your-turn');
      }
      const rolled = reducer(game, { type: 'HUMAN_ROLL' });
      const order = rolled.meta?.order;
      if (!order) return this.update(room, rolled, room.players);
      // Settled: order[i] is the seat that plays as i from now on. Moving
      // everyone at once leaves no confirmation for the match to wait on;
      // `meta.rolls` still tells, by seat, how it came about.
      return this.update(
        room,
        reducer(rolled, { type: 'MARK_ROLL_SHOWN' }),
        SEATS.map((s) => order.indexOf(s) as PlayerId),
      );
    }

    if (inPreGame(game) || game.current !== pid) {
      return this.refuse(ws, 'not-your-turn');
    }
    const next = reducer(
      game,
      msg.type === 'skip'
        ? { type: 'SKIP', pid }
        : {
            type: 'PLACE',
            pid,
            pieceId: msg.pieceId,
            shape: msg.shape,
            at: msg.at,
          },
    );
    // The reducer gives back the very same state for a move it won't have.
    if (next === game) return this.refuse(ws, 'illegal-move');
    this.update(room, next, room.players);
  }

  private leave(room: RoomData, ws: WebSocket, seat: Seat) {
    ws.serializeAttachment(null);
    ws.close(1000, 'left');
    if (!isPlaying(room)) {
      this.save({ ...room, guests: room.guests.with(seat, null) });
    }
    this.tellRoom();
  }

  /** ---------- Keeping and telling ---------- */

  private save(room: RoomData) {
    this.room = { ...room, lastUsed: Date.now() };
    this.ctx.storage.kv.put('room', this.room);
  }

  /** Keeps and tells what was just done, and what the bots do next. They
   *  don't wait between moves, as a timer would keep the room awake. */
  private update(room: RoomData, game: GameState, players: PlayerId[]) {
    const states = [game, ...botTurns(game)];
    this.save({ ...room, game: states[states.length - 1], players });
    for (const state of states) this.broadcast(gameMessage(state, players));
  }

  private gone(ws: WebSocket) {
    const seat = seatOf(ws);
    ws.serializeAttachment(null);
    // Finishes the closing handshake; harmless if that is already done.
    ws.close();
    if (seat !== null && this.room) this.tellRoom();
  }

  private tellRoom() {
    const { room } = this;
    if (!room) return;
    this.broadcast({
      type: 'room',
      seats: room.guests.map((guest, i) => {
        const seat = i as Seat;
        return (
          guest && {
            name: guest.name || defaultName(seat),
            connected: this.at(seat).length > 0,
          }
        );
      }),
      host: this.host(room),
    });
  }

  /** The first seat with someone there, so a match never waits on a host who
   *  has gone. */
  private host(room: RoomData): Seat | null {
    return SEATS.find((s) => room.guests[s] && this.at(s).length) ?? null;
  }

  /** The open connections of a seat: one at most, but while it is replaced. */
  private at(seat: Seat) {
    return this.ctx
      .getWebSockets()
      .filter((ws) => isOpen(ws) && seatOf(ws) === seat);
  }

  private broadcast(msg: ServerMessage) {
    for (const ws of this.ctx.getWebSockets()) {
      if (seatOf(ws) !== null) send(ws, msg);
    }
  }

  private refuse(ws: WebSocket, code: ErrorCode) {
    send(ws, { type: 'error', code });
  }

  private turnAway(ws: WebSocket, code: ErrorCode, closeCode: number) {
    this.refuse(ws, code);
    ws.close(closeCode, code);
  }
}

const isPlaying = ({ game }: RoomData) => !!game && !game.winnerIds;

/** The match after each move of the bots, up to a person's turn or the end. */
function* botTurns(game: GameState) {
  let now = game;
  while (!inPreGame(now) && !now.winnerIds && now.players[now.current].isBot) {
    const pid = now.current;
    const move = botMove(now, pid);
    const next = reducer(
      now,
      move ? { type: 'PLACE', pid, ...move } : { type: 'SKIP', pid },
    );
    if (next === now) throw new Error('a bot made a move the rules refuse');
    yield next;
    now = next;
  }
}

const gameMessage = (state: GameState, players: PlayerId[]) =>
  ({ type: 'game', state, players }) satisfies ServerMessage;

const seatOf = (ws: WebSocket): Seat | null =>
  (ws.deserializeAttachment() as Attachment)?.seat ?? null;

const isOpen = (ws: WebSocket) => ws.readyState === WebSocket.OPEN;

function send(ws: WebSocket, msg: ServerMessage) {
  if (isOpen(ws)) ws.send(JSON.stringify(msg));
}
