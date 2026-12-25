import { DurableObject } from 'cloudflare:workers';
import { botMove } from '../../src/bots';
import { cleanName, defaultName } from '../../src/names';
import {
  CLOSE,
  MIN_PEOPLE,
  PING,
  PONG,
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

/** A match waits this long for someone who is away, then a bot plays for them
 *  until they are back. */
export const AWAY_MS = 45 * 1000;
/** A connection this silent is dead: far longer than PING_MS, as a browser
 *  slows down the tabs that are out of sight. */
export const SILENT_MS = 90 * 1000;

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
  /** During a match: since when each seat's person is away, while someone else
   *  is there to wait for them. */
  away: (number | null)[];
  lastUsed: number;
};

/** A match, and who each seat plays. */
type Match = { game: GameState; players: PlayerId[] };

/** Kept with each connection through sleep; null until it has joined. */
type Attachment = { seat: Seat; since: number } | null;

export class Room extends DurableObject<Env> {
  private room: RoomData | null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = ctx.storage.kv.get<RoomData>('room') ?? null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  /** Opens the room; false if its code is taken. */
  async create(code: string): Promise<boolean> {
    if (this.room) return false;
    this.save({
      code,
      guests: SEATS.map(() => null),
      game: null,
      players: [...SEATS],
      away: SEATS.map(() => null),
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

  /** Bots stand in for people who stay away; an unused room is deleted. */
  async alarm() {
    const { room } = this;
    if (room && room.lastUsed + ROOM_TTL_MS > Date.now()) {
      this.hangUpOnTheSilent();
      this.standIn();
      await this.setNextAlarm();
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
      this.join(room, ws, msg);
      return this.setNextAlarm();
    }
    if (seat === null) return this.refuse(ws, 'not-joined');

    switch (msg.type) {
      case 'start':
        this.start(room, ws, seat, msg.botLevel);
        return this.setNextAlarm();
      case 'leave':
        this.leave(room, ws, seat);
        return this.setNextAlarm();
      default:
        return this.play(room, ws, seat, msg);
    }
  }

  async webSocketClose(ws: WebSocket) {
    this.gone(ws);
    await this.setNextAlarm();
  }

  async webSocketError(ws: WebSocket) {
    this.gone(ws);
    await this.setNextAlarm();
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
    // Bots don't play on while nobody is there: they may have a turn due.
    const wasEmpty = !this.someoneIn(room);
    ws.serializeAttachment({
      seat,
      since: Date.now(),
    } satisfies Attachment);
    const now = { ...room, guests: room.guests.with(seat, guest) };
    this.save(now);

    send(ws, { type: 'welcome', code: room.code, seat, token: guest.token });
    this.tellRoom();
    const { game, players } = room;
    if (!game) return;
    if (isPlaying(room) && (wasEmpty || game.players[players[seat]].isBot)) {
      const back = playedBy(game, players[seat], 'person');
      this.update(this.room!, { game: back, players });
    } else send(ws, gameMessage({ game, players }));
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
    this.update({ ...room, guests }, { game, players: [...SEATS] });
    this.tellRoom();
  }

  private play(
    room: RoomData,
    ws: WebSocket,
    seat: Seat,
    msg: Extract<ClientMessage, { type: 'roll' | 'place' | 'skip' }>,
  ) {
    if (!room.game || !isPlaying(room)) return this.refuse(ws, 'no-match');
    const { game, players } = room;
    const pid = players[seat];

    if (msg.type === 'roll') {
      if (game.meta?.rollQueue?.[0] !== pid) {
        return this.refuse(ws, 'not-your-turn');
      }
      return this.update(room, rollNext({ game, players }));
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
    this.update(room, { game: next, players });
  }

  private leave(room: RoomData, ws: WebSocket, seat: Seat) {
    ws.serializeAttachment(null);
    ws.close(1000, 'left');
    const guests = room.guests.with(seat, null);
    const { game, players } = room;
    if (!game || !isPlaying(room)) {
      this.save({ ...room, guests });
    } else if (!guests.some(Boolean)) {
      // Nobody can come back to it: the room is free for another match.
      this.save({ ...room, guests, game: null });
    } else {
      this.update(
        { ...room, guests },
        { game: playedBy(game, players[seat], 'bot'), players },
      );
    }
    this.tellRoom();
  }

  /** ---------- People who are away ---------- */

  /** Notes who is away. Without anyone to wait for them, nobody is: the wait
   *  starts when the first one is back. */
  private attend() {
    const { room } = this;
    if (!room) return;
    const waited = isPlaying(room) && this.someoneIn(room);
    const away = room.guests.map((guest, i) =>
      waited && guest && !this.at(i as Seat).length
        ? (room.away[i] ?? Date.now())
        : null,
    );
    if (away.some((since, i) => since !== room.away[i])) {
      this.room = { ...room, away };
      this.ctx.storage.kv.put('room', this.room);
    }
  }

  /** Bots play for those who have been away for too long. */
  private standIn() {
    const { room } = this;
    if (!room?.game || !isPlaying(room) || !this.someoneIn(room)) return;
    const { players } = room;
    const game = SEATS.filter((s) => {
      const since = room.away[s];
      return since !== null && since + AWAY_MS <= Date.now();
    }).reduce((g, s) => playedBy(g, players[s], 'bot'), room.game);
    if (game !== room.game) this.update(room, { game, players });
  }

  /** A phone that loses its network doesn't close its connection. */
  private hangUpOnTheSilent() {
    for (const ws of this.ctx.getWebSockets()) {
      const joined = attachmentOf(ws);
      if (!joined || !isOpen(ws)) continue;
      const ping = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime();
      const heard = Math.max(joined.since, ping ?? 0);
      if (heard + SILENT_MS > Date.now()) continue;
      this.gone(ws);
      // Away since then, not since it was noticed.
      const { room } = this;
      if (room && room.away[joined.seat] !== null) {
        this.save({ ...room, away: room.away.with(joined.seat, heard) });
      }
    }
  }

  /** The room's one alarm: when to look again at who is away, during a match
   *  with someone in it, else when to delete the room. */
  private async setNextAlarm() {
    const { room } = this;
    if (!room) return;
    const end = room.lastUsed + ROOM_TTL_MS;
    let next = end;
    if (room.game && isPlaying(room) && this.someoneIn(room)) {
      const { game, players } = room;
      const due = SEATS.filter((s) => !game.players[players[s]].isBot).map(
        (s) => (room.away[s] ?? Date.now()) + AWAY_MS,
      );
      next = Math.min(end, ...due);
    }
    // Each time it is set counts as a write: leave one that comes first, as
    // it looks again by itself.
    const set = await this.ctx.storage.getAlarm();
    if (set === null || set > next) await this.ctx.storage.setAlarm(next);
  }

  /** ---------- Keeping and telling ---------- */

  private save(room: RoomData) {
    this.room = { ...room, lastUsed: Date.now() };
    this.ctx.storage.kv.put('room', this.room);
  }

  /** Keeps and tells what was just done, and what the bots do next. They
   *  don't wait between moves, as a timer would keep the room awake. */
  private update(room: RoomData, match: Match) {
    const steps = [match, ...(this.someoneIn(room) ? botTurns(match) : [])];
    this.save({ ...room, ...steps[steps.length - 1] });
    for (const step of steps) this.broadcast(gameMessage(step));
  }

  private gone(ws: WebSocket) {
    const seat = seatOf(ws);
    ws.serializeAttachment(null);
    // Finishes the closing handshake; harmless if that is already done.
    ws.close();
    if (seat !== null && this.room) this.tellRoom();
  }

  private tellRoom() {
    this.attend();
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

  private someoneIn(room: RoomData) {
    return this.host(room) !== null;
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

/** The match with this player's turns played by a bot, or by the person. */
function playedBy(game: GameState, pid: PlayerId, who: 'bot' | 'person') {
  const isBot = who === 'bot';
  if (game.players[pid].isBot === isBot) return game;
  return {
    ...game,
    players: game.players.map((p) => (p.id === pid ? { ...p, isBot } : p)),
  };
}

/** After the roll of the next person in the queue. */
function rollNext({ game, players }: Match): Match {
  const rolled = reducer(game, { type: 'HUMAN_ROLL' });
  const order = rolled.meta?.order;
  if (!order) return { game: rolled, players };
  // Settled: order[i] is the seat that plays as i from now on. Moving everyone
  // at once leaves no confirmation for the match to wait on; `meta.rolls`
  // still tells, by seat, how it came about.
  return {
    game: reducer(rolled, { type: 'MARK_ROLL_SHOWN' }),
    players: SEATS.map((s) => order.indexOf(s) as PlayerId),
  };
}

/** The match after each step of the bots, up to where a person has to act, or
 *  the end. Before the first move, they roll for people who are gone. */
function* botTurns(match: Match) {
  let now = match;
  while (!now.game.winnerIds) {
    const { game, players } = now;
    if (inPreGame(game)) {
      const roller = game.meta?.rollQueue?.[0];
      if (roller === undefined || !game.players[roller].isBot) return;
      now = rollNext(now);
    } else {
      const pid = game.current;
      if (!game.players[pid].isBot) return;
      const move = botMove(game, pid);
      const next = reducer(
        game,
        move ? { type: 'PLACE', pid, ...move } : { type: 'SKIP', pid },
      );
      if (next === game) throw new Error('a bot made a move the rules refuse');
      now = { game: next, players };
    }
    yield now;
  }
}

const gameMessage = ({ game, players }: Match) =>
  ({ type: 'game', state: game, players }) satisfies ServerMessage;

const attachmentOf = (ws: WebSocket) =>
  ws.deserializeAttachment() as Attachment;

const seatOf = (ws: WebSocket): Seat | null => attachmentOf(ws)?.seat ?? null;

const isOpen = (ws: WebSocket) => ws.readyState === WebSocket.OPEN;

function send(ws: WebSocket, msg: ServerMessage) {
  if (isOpen(ws)) ws.send(JSON.stringify(msg));
}
