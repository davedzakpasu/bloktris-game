import { exports } from 'cloudflare:workers';
import { expect } from 'vitest';
import {
  PONG,
  PROTOCOL_VERSION,
  type ErrorCode,
  type Seat,
  type ServerMessage,
} from '../../src/online/protocol';
import { placementsFor } from '../../src/placements';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
type Game = Of<'game'>;

export async function createRoom(): Promise<string> {
  const res = await exports.default.fetch('https://rooms.test/rooms', {
    method: 'POST',
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { code: string }).code;
}

/** A player's end of a connection, reading its messages in order. */
export class Client {
  seat!: Seat;
  token!: string;
  pongs = 0;
  /** Close code, once the server has closed the connection. */
  readonly closed: Promise<number>;
  private inbox: ServerMessage[] = [];
  private wake = () => {};

  private constructor(private ws: WebSocket) {
    ws.addEventListener('message', (e) => {
      if (e.data === PONG) {
        this.pongs++;
        return;
      }
      this.inbox.push(JSON.parse(e.data as string));
      this.wake();
    });
    this.closed = new Promise((resolve) =>
      ws.addEventListener('close', (e) => resolve(e.code)),
    );
    ws.accept();
  }

  static async open(code: string, headers: Record<string, string> = {}) {
    const res = await exports.default.fetch(
      `https://rooms.test/rooms/${code}/ws`,
      { headers: { Upgrade: 'websocket', ...headers } },
    );
    expect(res.status).toBe(101);
    return new Client(res.webSocket!);
  }

  static async join(code: string, name = '', token?: string) {
    const client = await Client.open(code);
    client.send({ type: 'join', v: PROTOCOL_VERSION, name, token });
    const welcome = await client.next('welcome');
    client.seat = welcome.seat;
    client.token = welcome.token;
    return client;
  }

  /** Anything at all, as a broken or hostile client could. */
  send(msg: unknown) {
    this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }

  close() {
    this.ws.close(1000);
  }

  /** The next message of this type that passes, dropping those before it. */
  async next<T extends ServerMessage['type']>(
    type: T,
    passes: (msg: Of<T>) => boolean = () => true,
  ): Promise<Of<T>> {
    for (;;) {
      const msg = this.inbox.shift();
      if (!msg) {
        await new Promise<void>((resolve) => (this.wake = resolve));
      } else if (msg.type === type && passes(msg as Of<T>)) {
        return msg as Of<T>;
      }
    }
  }

  /** What is waiting to be read, once the server has answered this client. */
  async unread() {
    this.send('?');
    const before: ServerMessage[] = [];
    for (;;) {
      const msg = this.inbox.shift();
      if (!msg) await new Promise<void>((resolve) => (this.wake = resolve));
      else if (msg.type === 'error' && msg.code === 'bad-message')
        return before;
      else before.push(msg);
    }
  }

  async refused(msg: unknown): Promise<ErrorCode> {
    this.send(msg);
    return (await this.next('error')).code;
  }
}

/** Four players in a new room, in seat order. */
export async function fullRoom() {
  const code = await createRoom();
  const clients: Client[] = [];
  for (const name of ['Ann', 'Bo', 'Cy', 'Di']) {
    clients.push(await Client.join(code, name));
  }
  return { code, clients };
}

/** The same, past the dice roll. */
export async function match() {
  const room = await fullRoom();
  const { clients } = room;
  clients[0].send({ type: 'start' });
  let game = await everyone(clients);
  while (game.state.meta?.rollPending) {
    clients[game.state.meta.rollQueue![0]].send({ type: 'roll' });
    game = await everyone(clients);
  }
  return { ...room, game };
}

/** The next state, checked to be the same for all. */
export async function everyone(clients: Client[]): Promise<Game> {
  const games = await Promise.all(clients.map((c) => c.next('game')));
  for (const game of games) expect(game).toEqual(games[0]);
  return games[0];
}

/** Whose turn it is. */
export const mover = (clients: Client[], { state, players }: Game) =>
  clients.find((c) => players[c.seat] === state.current)!;

export function legalMove({ state }: Game) {
  const pid = state.current;
  for (const pieceId of state.players[pid].remaining) {
    const [move] = placementsFor(state, pid, pieceId);
    if (move) {
      return { type: 'place', pieceId, shape: move.shape, at: move.at };
    }
  }
  throw new Error('nothing fits');
}
