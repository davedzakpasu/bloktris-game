/**
 * What the app and the room server (`server/`) say to each other. Both import
 * this file, so keep it free of React Native and of Cloudflare.
 *
 * Every message is one JSON object. The server never trusts a player to say
 * who they are: that comes from their connection.
 */
import { isBotLevel } from '../state/reducer';
import type { BotLevel, GameState, PlayerId, Shape } from '../types';

/** Raise it when older apps could no longer play with newer ones. */
export const PROTOCOL_VERSION = 1;

/** A chair of the room, 0..3. It never changes, unlike the colour played:
 *  the dice roll decides that anew for each match (`players` in `game`). */
export type Seat = 0 | 1 | 2 | 3;

/** With fewer, it would be a match against bots only. */
export const MIN_PEOPLE = 2;

export type ClientMessage =
  /** First message of every connection. `token` takes one's seat back. */
  | { type: 'join'; v: number; name: string; token?: string }
  /** The host only, with two people or more there: a match, or another one.
   *  Bots of this level (normal by default) play the other seats. */
  | { type: 'start'; botLevel?: BotLevel }
  | { type: 'roll' }
  | {
      type: 'place';
      pieceId: string;
      shape: Shape;
      at: { x: number; y: number };
    }
  | { type: 'skip' }
  /** Gives the seat up for good; during a match, a bot plays on. */
  | { type: 'leave' };

/**
 * Besides the messages: sent now and then, and answered without waking the
 * room. It tells both ends that the connection still works.
 */
export const PING = 'ping';
export const PONG = 'pong';
/** Between two of them. Browsers slow this down to once a minute in a tab out
 *  of sight, so only a longer silence means anything. */
export const PING_MS = 10_000;

export type SeatView = { name: string; connected: boolean };

export type ServerMessage =
  /** To the one who joined. Keep `token` (secret) to come back later. */
  | { type: 'welcome'; code: string; seat: Seat; token: string }
  /** Who is there, seat by seat; to everyone whenever it changes. */
  | {
      type: 'room';
      /** null for a free seat; during a match, a bot plays it. */
      seats: (SeatView | null)[];
      host: Seat | null;
    }
  /**
   * The whole match, to everyone after each accepted action, then after each
   * bot's move that follows it (all at once: showing them one by one is for
   * the app), and to anyone who comes back. `players[seat]` is who that seat
   * plays as in `state.players`: its own number until the dice have settled
   * the order. A bot plays for people who have left or stay away: they keep
   * their name, with `isBot` set, until they are back.
   */
  | { type: 'game'; state: GameState; players: PlayerId[] }
  /** To the sender only; nothing has changed. */
  | { type: 'error'; code: ErrorCode };

export type ErrorCode =
  | 'bad-message'
  | 'old-version'
  | 'no-room'
  | 'full'
  | 'started'
  | 'not-joined'
  | 'not-host'
  | 'not-ready'
  | 'no-match'
  | 'not-your-turn'
  | 'illegal-move';

/** Why the server closes a connection (WebSocket close codes). */
export const CLOSE = {
  /** The same player came back on another connection. */
  replaced: 4001,
  oldVersion: 4002,
  full: 4003,
  noRoom: 4004,
  /** A match is on, without this player. */
  started: 4005,
  /** Too many tries at joining rooms from this address: only for now. */
  tooMany: 4006,
} as const;

/** ---------- Room codes ---------- */

/** No 0/O, 1/I/L, 2/Z, 5/S, 8/B or U/V: easy to read out and to type. */
export const CODE_LETTERS = 'ACDEFGHJKMNPQRTVWXY34679';
export const CODE_LENGTH = 5;

/** A typed code as the server knows it, or null if it can't be one. */
export function readCode(text: string): string | null {
  const code = text.replace(/[\s-]/g, '').toUpperCase();
  return code.length === CODE_LENGTH &&
    [...code].every((c) => CODE_LETTERS.includes(c))
    ? code
    : null;
}

/** ---------- Reading what a player sent ---------- */

/** Far more than any real message needs. */
const MAX_MESSAGE = 1024;
/** The longest piece. */
const MAX_SIDE = 5;

const isShape = (v: unknown): v is Shape =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.length <= MAX_SIDE &&
  v.every(
    (row) =>
      Array.isArray(row) &&
      row.length > 0 &&
      row.length <= MAX_SIDE &&
      row.length === v[0].length &&
      row.every((c) => c === 0 || c === 1),
  );

/**
 * The message, rebuilt from the fields it should have, or null. This only
 * checks its form: whether a move is allowed is for the reducer to say.
 */
export function readClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return null;
  let msg: Record<string, unknown> | null;
  try {
    msg = JSON.parse(raw);
  } catch {
    return null;
  }
  switch (msg?.type) {
    case 'join': {
      const { v, name, token } = msg;
      if (typeof v !== 'number' || typeof name !== 'string') return null;
      if (token !== undefined && typeof token !== 'string') return null;
      return { type: 'join', v, name, ...(token ? { token } : {}) };
    }
    case 'place': {
      const { pieceId, shape } = msg;
      const at = msg.at as { x?: unknown; y?: unknown } | null | undefined;
      const x = at?.x;
      const y = at?.y;
      if (typeof pieceId !== 'string' || !isShape(shape)) return null;
      if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
      return {
        type: 'place',
        pieceId,
        shape,
        at: { x: x as number, y: y as number },
      };
    }
    case 'start': {
      const { botLevel } = msg;
      if (botLevel === undefined) return { type: 'start' };
      return isBotLevel(botLevel) ? { type: 'start', botLevel } : null;
    }
    case 'roll':
    case 'skip':
    case 'leave':
      return { type: msg.type };
    default:
      return null;
  }
}
