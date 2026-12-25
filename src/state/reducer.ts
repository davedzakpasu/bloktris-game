import { BOARD_SIZE } from '../constants';
import { cleanName } from '../names';
import { ALL_PIECE_IDS, ORIENTATIONS } from '../pieces';
import {
  PLAYER_COLORS,
  applyMove,
  hasAnyLegalMove,
  isGameOver,
  isLegalMove,
  nextPlayer,
  pickWinners,
} from '../rules';
import {
  BotLevel,
  GameState,
  MatchMeta,
  PieceId,
  PlacedPiece,
  PlayerColor,
  PlayerId,
  PlayerState,
  Shape,
} from '../types';
import {
  buildPlayers,
  makeEmptyBoard,
  withScores,
  type Humans,
} from './helpers';
import { advanceRolls, rollValue, seatOrder } from './turnOrder';

function makeMatchId() {
  const t = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const date = `${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${date}-${rand}`;
}

/** ---------- Helpers ---------- */
/** An integer seat id 0..3 (rejects -1, 1.5, NaN, strings). */
const isSeat = (n: unknown): n is PlayerId =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 3;

export const isBotLevel = (v: unknown): v is BotLevel =>
  v === 'easy' || v === 'normal' || v === 'hard';

/** A non-empty rectangular grid of 0/1 cells. */
const isShape = (v: unknown): v is Shape =>
  Array.isArray(v) &&
  v.length > 0 &&
  Array.isArray(v[0]) &&
  v[0].length > 0 &&
  v.every(
    (row) =>
      Array.isArray(row) &&
      row.length === v[0].length &&
      row.every((c) => c === 0 || c === 1),
  );

function normalizeBoard(b: unknown): (PlayerId | null)[][] {
  const size = BOARD_SIZE;
  if (!Array.isArray(b) || b.length === 0) return makeEmptyBoard();
  const rows = b as unknown[];
  const out = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const row = Array.isArray(rows[y]) ? (rows[y] as unknown[]) : null;
      const cell = row && row[x];
      return isSeat(cell) ? cell : null;
    }),
  );
  return out;
}

function boardHasAnyTiles(b: (PlayerId | null)[][]): boolean {
  for (let y = 0; y < b.length; y++)
    for (let x = 0; x < b[0].length; x++) if (b[y][x] !== null) return true;
  return false;
}

function boardFromHistory(
  history: Array<{
    player: PlayerId;
    at: { x: number; y: number };
    shape: number[][];
  }>,
): (PlayerId | null)[][] {
  const b = makeEmptyBoard();
  for (const mv of history) {
    const { player, at, shape } = mv || {};
    if (!shape || !Array.isArray(shape)) continue;
    for (let yy = 0; yy < shape.length; yy++) {
      for (let xx = 0; xx < shape[0].length; xx++) {
        if (shape[yy][xx]) {
          const gx = at.x + xx,
            gy = at.y + yy;
          if (gx >= 0 && gy >= 0 && gx < BOARD_SIZE && gy < BOARD_SIZE) {
            b[gy][gx] = player;
          }
        }
      }
    }
  }
  return b;
}

function sanitizeSavedState(raw: unknown): GameState | null {
  try {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    if (!Array.isArray(obj.players) || obj.players.length !== 4) return null;

    const rawMeta =
      obj.meta && typeof obj.meta === 'object'
        ? (obj.meta as Record<string, unknown>)
        : {};
    // Saved mid dice-roll: seats were never re-ordered, so there is nothing
    // worth resuming. Start fresh instead of resuming a half-set-up match.
    if (rawMeta.rollPending || (rawMeta.lastRoll && !rawMeta.showedRollOnce))
      return null;

    let board = normalizeBoard(obj.board);
    const rawHistory = Array.isArray(obj.history)
      ? (obj.history as unknown[])
      : [];

    const isPlacedPiece = (mv: unknown): mv is PlacedPiece => {
      if (!mv || typeof mv !== 'object') return false;
      const m = mv as Record<string, unknown>;
      const at = m.at as Record<string, unknown> | null | undefined;
      return (
        isSeat(m.player) &&
        typeof m.pieceId === 'string' &&
        (ALL_PIECE_IDS as readonly string[]).includes(m.pieceId) &&
        !!at &&
        typeof at === 'object' &&
        Number.isInteger(at.x) &&
        Number.isInteger(at.y) &&
        isShape(m.shape)
      );
    };

    const history: PlacedPiece[] = rawHistory.filter(
      isPlacedPiece,
    ) as PlacedPiece[];

    // If the saved board is empty but we have history, rebuild it.
    if (!boardHasAnyTiles(board) && history.length) {
      board = boardFromHistory(history);
    }

    // Helper to validate piece ids
    const isPieceId = (pid: unknown): pid is PieceId =>
      typeof pid === 'string' &&
      (ALL_PIECE_IDS as readonly string[]).includes(pid);

    // Coerce players array to ids [0..3] and clamp fields
    const playersById = new Map<number, Record<string, unknown>>();
    for (const p of obj.players as unknown[]) {
      if (
        p &&
        typeof p === 'object' &&
        'id' in p &&
        typeof (p as { id: unknown }).id === 'number'
      ) {
        playersById.set((p as { id: number }).id, p as Record<string, unknown>);
      }
    }
    const players: PlayerState[] = [0, 1, 2, 3].map((id) => {
      const p = playersById.get(id);
      const rawRemaining = p?.['remaining'];
      const remaining = Array.isArray(rawRemaining)
        ? [...new Set((rawRemaining as unknown[]).filter(isPieceId))]
        : [...ALL_PIECE_IDS];
      const rawColor = p?.['color'];
      const color =
        typeof rawColor === 'string' &&
        (PLAYER_COLORS as readonly string[]).includes(rawColor)
          ? (rawColor as PlayerColor)
          : PLAYER_COLORS[id];
      const isBot = !!p?.['isBot'];
      const name = isBot ? '' : cleanName(p?.['name']);
      return {
        id: id as PlayerId,
        color,
        remaining,
        hasPlayed: !!p?.['hasPlayed'],
        isBot,
        ...(name ? { name } : {}),
        score: 0, // recompute below
        // Keep a voluntary pass (Skip) across resume; re-checked below.
        active: p?.['active'] !== false,
      };
    });

    // Recompute hasPlayed from history (more reliable than old saves)
    const played = new Set<number>();
    for (const m of history) {
      played.add(m.player);
    }
    for (const p of players) p.hasPlayed = p.hasPlayed || played.has(p.id);

    // Current player clamp
    const current: PlayerId = isSeat(obj.current) ? obj.current : 0;

    // Meta: keep only what a resumed match needs. Roll bookkeeping (order,
    // rolls, queues) is spent once seats are set and must not be replayed.
    const meta: MatchMeta = {
      matchId:
        typeof rawMeta.matchId === 'string' ? rawMeta.matchId : makeMatchId(),
      ...(typeof rawMeta.rngSeed === 'string'
        ? { rngSeed: rawMeta.rngSeed }
        : {}),
      // Matches from before there were levels go on as normal.
      ...(isBotLevel(rawMeta.botLevel) ? { botLevel: rawMeta.botLevel } : {}),
      rollPending: false,
      showedRollOnce: true,
      hydrated: true,
    };

    // Build preliminary state
    let s: GameState = {
      board,
      players,
      current,
      history,
      winnerIds: null,
      meta,
    };

    // Refresh active flags using current rules
    s.players = withScores(
      s.players.map((p) => ({
        ...p,
        active: p.active && hasAnyLegalMove(s.players, p.id, s.board),
      })),
      history,
    );

    // Winners come from the rules, never from the save: an old or edited
    // save can't name its own winners or keep ones from older scoring.
    if (isGameOver(s.players, s.board)) s.winnerIds = pickWinners(s.players);

    // Clamp current to a still-active slot if the saved one is unusable
    if (!s.players[s.current]?.active) {
      // rotate until we find someone who can move, or keep as-is if nobody can
      for (let i = 1; i <= 4; i++) {
        const pid = ((s.current + i) % 4) as PlayerId;
        if (s.players[pid].active) {
          s = { ...s, current: pid };
          break;
        }
      }
    }

    return s;
  } catch {
    return null;
  }
}

/** ---------- Actions ---------- */
export type Action =
  | {
      type: 'START';
      humans: Humans;
      seed?: string;
      botLevel?: BotLevel;
      /** Of several people, seat by seat; '' for one who gave none. */
      names?: readonly string[];
    }
  | { type: 'CANCEL_ROLL' } // back out before play starts
  | { type: 'HUMAN_ROLL' } // rolls for next human in queue
  | {
      type: 'PLACE';
      pid: PlayerId;
      pieceId: string;
      shape: number[][];
      at: { x: number; y: number };
    }
  | { type: 'SKIP'; pid: PlayerId }
  | { type: 'MARK_ROLL_SHOWN' }
  | { type: 'HYDRATE'; payload: unknown }; // raw save; sanitized here

/** ---------- Initial ---------- */
export const initial: GameState = {
  board: makeEmptyBoard(),
  players: [],
  current: 0,
  history: [],
  winnerIds: null,
  meta: {}, // see types.ts MatchMeta
};

/** ---------- Turn guards ---------- */

/** True while the dice roll or its results screen is still up. */
export function inPreGame(state: GameState): boolean {
  const m = state.meta;
  return !!m?.rollPending || (!!m?.lastRoll && !m?.showedRollOnce);
}

/** A match worth offering "Resume" for: past the dice roll, unfinished. */
export function isResumable(state: GameState): boolean {
  return state.players.length === 4 && !state.winnerIds && !inPreGame(state);
}

/** Is it `pid`'s turn in a running match (past the dice roll, not over)?
 *  SKIP needs only this, so a turn can always be moved on. */
function canAct(state: GameState, pid: PlayerId): boolean {
  return (
    !state.winnerIds &&
    !inPreGame(state) &&
    pid === state.current &&
    !!state.players[pid]
  );
}

function sameShape(a: Shape, b: Shape): boolean {
  return (
    a.length === b.length &&
    a.every(
      (row, y) =>
        Array.isArray(b[y]) &&
        row.length === b[y].length &&
        row.every((v, x) => !!v === !!b[y][x]),
    )
  );
}

/** PLACE is accepted only for the current player, with a piece they still
 *  hold, in one of that piece's real orientations, on a legal cell. */
function isValidPlacement(
  state: GameState,
  action: Extract<Action, { type: 'PLACE' }>,
): boolean {
  const { pid, pieceId, shape, at } = action;
  if (!canAct(state, pid) || !state.players[pid].active) return false;
  const remaining: readonly string[] = state.players[pid].remaining;
  if (!remaining.includes(pieceId)) return false;
  if (!Array.isArray(shape) || !shape.length) return false;
  if (!ORIENTATIONS[pieceId as PieceId].some((o) => sameShape(o, shape)))
    return false;
  return isLegalMove(state, pid, shape, at);
}

/** ---------- Reducer ---------- */
export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'START': {
      const humans = action.humans;
      const players = buildPlayers(humans, action.names ?? []);

      // seed & match id
      const matchId = makeMatchId();
      const rngSeed = action.seed ?? matchId; // default: use matchId

      // queue human seats (in seat index order)
      const rollQueue: PlayerId[] = players
        .filter((p) => !p.isBot)
        .map((p) => p.id);

      const playersWithScores = withScores(players, []);

      return {
        ...state,
        board: makeEmptyBoard(),
        players: playersWithScores,
        current: 0, // temp
        history: [],
        winnerIds: null,
        meta: {
          matchId,
          rngSeed,
          ...(players.some((p) => p.isBot)
            ? { botLevel: action.botLevel ?? 'normal' }
            : {}),
          rollPending: true,
          rollQueue,
          rolls: players.map(() => []),
          lastRoll: undefined,
          showedRollOnce: false,
          previous: isResumable(state) ? state : state.meta?.previous,
        },
      };
    }

    case 'CANCEL_ROLL':
      return inPreGame(state) ? (state.meta?.previous ?? initial) : state;

    case 'HUMAN_ROLL': {
      const { meta } = state;
      if (!meta?.rollPending || !meta.rollQueue?.length) return state;

      const { rngSeed, rolls = [] } = meta;
      const [roller, ...waiting] = meta.rollQueue;
      const rolled = rolls.map((r, seat) =>
        seat === roller
          ? [...r, rollValue(rngSeed, roller, false, r.length)]
          : r,
      );
      if (waiting.length) {
        return {
          ...state,
          meta: { ...meta, rolls: rolled, rollQueue: waiting },
        };
      }

      // Everyone asked has rolled: bots roll, and tied humans go again.
      const next = advanceRolls(
        rngSeed,
        rolled,
        (seat) => state.players[seat].isBot,
      );
      if (next.queue.length) {
        return {
          ...state,
          meta: {
            ...meta,
            rolls: next.rolls,
            rollQueue: next.queue,
            ties: next.ties,
          },
        };
      }

      // Settled. Players keep their seats until MARK_ROLL_SHOWN.
      const order = seatOrder(next.rolls);
      return {
        ...state,
        meta: {
          ...meta,
          rolls: next.rolls,
          order,
          lastRoll: order.map((seat, i) => ({
            color: PLAYER_COLORS[i] as PlayerColor,
            rolls: next.rolls[seat],
          })),
          ties: undefined,
          rollPending: false,
          rollQueue: [],
          showedRollOnce: false,
        },
      };
    }

    case 'PLACE': {
      if (!isValidPlacement(state, action)) return state;
      const next = applyMove(
        state,
        action.pid,
        action.pieceId,
        action.shape,
        action.at,
      );

      // refresh active (pass is final) + recompute scores in ONE place
      next.players = withScores(
        next.players.map((p) => ({
          ...p,
          active: p.active && hasAnyLegalMove(next.players, p.id, next.board),
        })),
        next.history,
      );

      // Decide winners only from the refreshed scores above.
      next.winnerIds = isGameOver(next.players, next.board)
        ? pickWinners(next.players)
        : null;
      return next;
    }

    case 'SKIP': {
      if (!canAct(state, action.pid)) return state;
      const players = withScores(
        state.players.map((p) =>
          p.id === action.pid ? { ...p, active: false } : { ...p },
        ),
        state.history,
      );

      // Hand the turn to the next seat that can still move, not just +1.
      const current = nextPlayer(players, action.pid, state.board);
      const winnerIds = isGameOver(players, state.board)
        ? pickWinners(players)
        : null;

      return { ...state, players, current, winnerIds };
    }

    case 'MARK_ROLL_SHOWN': {
      const meta = state.meta || {};
      const baseColors = PLAYER_COLORS as readonly [
        PlayerColor,
        PlayerColor,
        PlayerColor,
        PlayerColor,
      ];

      // If we already reordered or no order was computed, just mark and bail.
      if (!meta.order || meta.order.length !== 4) {
        return {
          ...state,
          meta: { ...meta, showedRollOnce: true, previous: undefined },
        };
      }

      // Rebuild players in Blue→Yellow→Red→Green order, *moving* seat identities.
      const reordered = meta.order.map((oldSeatId, idx) => {
        const p = state.players[oldSeatId];
        return {
          ...p,
          id: idx as PlayerId,
          color: baseColors[idx],
        };
      });

      // Clear the order so we don't reorder again if MARK_ROLL_SHOWN fires twice
      const newMeta = {
        ...meta,
        showedRollOnce: true,
        order: undefined,
        previous: undefined, // the new match replaces it from here on
      };

      return {
        ...state,
        players: reordered,
        current: 0 as PlayerId, // Blue starts after results are acknowledged
        meta: newMeta,
      };
    }

    case 'HYDRATE': {
      // A save only restores into an empty provider: never over a match the
      // user already started (the async load can resolve after START).
      // Still rolling, though, it is the match that cancelling goes back to.
      const rolling = inPreGame(state) && !state.meta?.previous;
      if (state.players.length > 0 && !rolling) return state;
      const s = sanitizeSavedState(action.payload);
      if (!s) return state;
      if (!rolling) return s;
      return isResumable(s)
        ? { ...state, meta: { ...state.meta, previous: s } }
        : state;
    }

    default:
      return state;
  }
}
