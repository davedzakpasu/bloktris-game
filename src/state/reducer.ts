import { BOARD_SIZE } from '../constants';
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
  GameState,
  MatchMeta,
  PieceId,
  PlacedPiece,
  PlayerColor,
  PlayerId,
  PlayerState,
  Shape,
} from '../types';
import { buildPlayers, makeEmptyBoard, withScores } from './helpers';

/** ---------- Seeded RNG utilities ---------- */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function strToSeed(s: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seededDie(seed: string) {
  const rnd = mulberry32(strToSeed(seed));
  return () => 1 + Math.floor(rnd() * 6);
}
/** What a human seat rolls for turn order: fixed by the match's seed, so the
 *  dice animation can know where to land before HUMAN_ROLL records it. */
export const humanRollValue = (rngSeed: string | undefined, seat: PlayerId) =>
  seededDie(`${rngSeed}-H-${seat}`)();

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
      return {
        id: id as PlayerId,
        color,
        remaining,
        hasPlayed: !!p?.['hasPlayed'],
        isBot: !!p?.['isBot'],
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
  | { type: 'START'; humans: 1 | 4; seed?: string } // seed optional
  | { type: 'HUMAN_ROLL' } // rolls for next human in queue
  | { type: 'BOT_ROLL'; pid: PlayerId }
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
function inPreGame(state: GameState): boolean {
  const m = state.meta;
  return !!m?.rollPending || (!!m?.lastRoll && !m?.showedRollOnce);
}

/** A match worth offering "Resume" for: started, past the dice roll, unfinished. */
export function isResumable(state: GameState): boolean {
  return (
    state.players.length === 4 &&
    !state.winnerIds &&
    !inPreGame(state) &&
    state.history.length > 0
  );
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
      const players = buildPlayers(humans);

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
          rollPending: true,
          rollQueue,
          rolls: players.map((p) => ({ id: p.id, value: null })),
          lastRoll: undefined,
          showedRollOnce: false,
          botQueue: [],
        },
      };
    }

    case 'HUMAN_ROLL': {
      if (!state.meta?.rollPending || !state.meta.rollQueue?.length)
        return state;

      const baseColors = PLAYER_COLORS as readonly [
        PlayerColor,
        PlayerColor,
        PlayerColor,
        PlayerColor,
      ];
      const { rngSeed, rolls: rawRolls = [] } = state.meta;

      // 1) who rolls now?
      const rollerId = state.meta.rollQueue[0];

      // 2) deterministic human roll
      const humanValue = humanRollValue(rngSeed, rollerId);

      // 3) write it back into the seat-indexed rolls
      const seatRolls = rawRolls.map((r) =>
        r.id === rollerId ? { ...r, value: humanValue } : r,
      );

      // 4) still humans left?
      const remainingQueue = state.meta.rollQueue.slice(1);
      if (remainingQueue.length > 0) {
        return {
          ...state,
          meta: {
            ...state.meta,
            rolls: seatRolls,
            rollQueue: remainingQueue,
            rollPending: true,
          },
        };
      }

      // 5) no humans left → fill bots deterministically but keep seat index
      const filled = seatRolls.map((r) => {
        if (r.value != null) return r;
        const dieBot = seededDie(`${rngSeed}-B-${r.id}`);
        return { ...r, value: dieBot() };
      }) as { id: PlayerId; value: number }[];

      // 6) resolve ties deterministically (reroll tied seats by salt)
      const resolved = filled.slice();
      const tieBreaks: MatchMeta['tieBreaks'] = {};
      const nextValue = (id: PlayerId, iter: number) =>
        seededDie(`${rngSeed}-TB-${id}-${iter}`)();

      const hasTies = () => {
        const map: Record<number, PlayerId[]> = {};
        for (const r of resolved) (map[r.value] ||= []).push(r.id);
        return Object.values(map).some((ids) => ids.length > 1);
      };

      for (let iter = 1; iter <= 10 && hasTies(); iter++) {
        const groups: Record<number, number[]> = {};
        resolved.forEach((r, idx) => (groups[r.value] ||= []).push(idx));
        for (const k of Object.keys(groups)) {
          const g = groups[+k];
          if (g.length > 1) {
            for (const idx of g) {
              const id = resolved[idx].id;
              const to = nextValue(id, iter);
              const from = tieBreaks[id]?.from ?? resolved[idx].value;
              tieBreaks[id] = { from, to };
              resolved[idx] = { id, value: to };
            }
          }
        }
      }

      // 7) compute final order by value (desc), ties by id (asc)
      const order = resolved
        .slice()
        .sort((a, b) => b.value - a.value || a.id - b.id)
        .map((r) => r.id); // e.g. [2,0,3,1] (seat ids)

      // 8) Build display rows (Blue..Green with values) without touching players yet
      const lookup = new Map(resolved.map((r) => [r.id, r.value]));
      const lastRoll = order.map((oldSeatId, i) => ({
        color: baseColors[i],
        value: lookup.get(oldSeatId)!,
      }));

      return {
        ...state,
        // keep players & board untouched here
        meta: {
          ...state.meta,
          rolls: resolved, // seat-indexed (id = original seat)
          order, // array of seat ids in Blue..Green order
          lastRoll, // for the result overlay
          tieBreaks,
          rollPending: false,
          rollQueue: [],
          showedRollOnce: false,
        },
      };
    }

    case 'BOT_ROLL': {
      const meta = state.meta || {};
      const { rngSeed, botQueue = [], rolls: rawRolls = [] } = meta;

      // If pid isn't in the queue (or there is no queue), ignore
      if (!botQueue.includes(action.pid)) return state;

      // 1) write bot value (seeded)
      const dieBot = seededDie(`${rngSeed}-B-${action.pid}`);
      const value = dieBot();
      const rolls = rawRolls.map((r) =>
        r.id === action.pid ? { ...r, value } : r,
      );

      const remaining = botQueue.filter((id) => id !== action.pid);

      // 2) if there are still bots left, just update queue & rolls
      if (remaining.length > 0) {
        return {
          ...state,
          meta: { ...meta, rolls, botQueue: remaining },
        };
      }

      // 3) last bot done → resolve ties, compute final order, reorder seats
      //    (Same logic you had in HUMAN_ROLL, but fed by the freshly-completed rolls)
      const baseColors = PLAYER_COLORS as readonly [
        PlayerColor,
        PlayerColor,
        PlayerColor,
        PlayerColor,
      ];

      let resolved = rolls as { id: PlayerId; value: number }[];
      const tieBreaks: Record<PlayerId, { from: number; to: number }> = {
        0: {
          from: 0,
          to: 0,
        },
        1: {
          from: 0,
          to: 0,
        },
        2: {
          from: 0,
          to: 0,
        },
        3: {
          from: 0,
          to: 0,
        },
      };
      const nextValue = (id: PlayerId, iter: number) =>
        seededDie(`${rngSeed}-TB-${id}-${iter}`)();

      const hasTies = () => {
        const map: Record<number, PlayerId[]> = {};
        for (const r of resolved) (map[r.value] ||= []).push(r.id);
        return Object.values(map).some((ids) => ids.length > 1);
      };

      // deterministic re-roll among tied groups until ties break (bounded)
      for (let iter = 1; iter <= 10 && hasTies(); iter++) {
        const groups: Record<number, number[]> = {};
        resolved.forEach((r, idx) => {
          (groups[r.value] ||= []).push(idx);
        });
        for (const k of Object.keys(groups)) {
          const g = groups[+k];
          if (g.length > 1) {
            for (const idx of g) {
              const id = resolved[idx].id;
              const from = resolved[idx].value;
              const to = nextValue(id, iter);
              if (!(id in tieBreaks)) tieBreaks[id] = { from, to };
              else tieBreaks[id].to = to;
              resolved[idx] = { id, value: to };
            }
          }
        }
      }

      // final sort: higher die first; break persistent ties by lower seat id
      resolved = resolved
        .slice()
        .sort((a, b) => b.value - a.value || a.id - b.id);

      // map old seat ids -> new Blue..Green order
      const order = resolved.map((r) => r.id); // e.g. [2,0,3,1]
      const reordered = order.map((oldId, idx) => {
        const p = state.players[oldId];
        return {
          ...p,
          id: idx as PlayerId,
          color: baseColors[idx],
        };
      });

      return {
        ...state,
        board: makeEmptyBoard(),
        players: reordered,
        current: 0 as PlayerId, // Blue starts
        history: [],
        winnerIds: null,
        meta: {
          ...meta,
          botQueue: [], // drained
          rolls: resolved, // final seat-id + value pairs (old ids)
          lastRoll: resolved.map((r, i) => ({
            color: baseColors[i],
            value: r.value,
          })),
          tieBreaks,
          showedRollOnce: false, // HUD will show the results overlay once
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
        return { ...state, meta: { ...meta, showedRollOnce: true } };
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
      const newMeta = { ...meta, showedRollOnce: true, order: undefined };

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
      if (state.players.length > 0) return state;
      const s = sanitizeSavedState(action.payload);
      return s ? s : state;
    }

    default:
      return state;
  }
}
