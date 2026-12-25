import { ALL_PIECE_IDS, ORIENTATIONS } from '../pieces';
import { PLAYER_COLORS } from '../rules';
import { flipH, rotate90 } from '../shape';
import type { GameState, PieceId, PlayerId, PlayerState } from '../types';
import {
  buildPlayers,
  makeEmptyBoard,
  scoreBreakdown,
  scoreForRemaining,
} from './helpers';
import { initial, isResumable, reducer } from './reducer';

/** 4 hot-seat players; seat 0 holds `p0`, the rest hold `others`. */
function stateWith(
  p0: PieceId[],
  others: PieceId[],
  othersActive: boolean,
): GameState {
  const players: PlayerState[] = buildPlayers(4).map((p) => {
    const remaining = p.id === 0 ? p0 : others;
    return {
      ...p,
      remaining,
      score: -scoreForRemaining(remaining),
      active: p.id === 0 ? true : othersActive,
    };
  });
  return {
    board: makeEmptyBoard(),
    players,
    current: 0,
    history: [],
    winnerIds: null,
    meta: { showedRollOnce: true },
  };
}

describe('winner selection', () => {
  it('scores the final placement before picking the winner', () => {
    // Everyone else is out with 1 square left; seat 0 places its last piece.
    const s = stateWith(['P1'], ['P1'], false);
    const next = reducer(s, {
      type: 'PLACE',
      pid: 0,
      pieceId: 'P1',
      shape: [[1]],
      at: { x: 0, y: 0 },
    });

    // All pieces placed, the single square last: +15 +5.
    expect(next.players[0].score).toBe(20);
    expect(next.players[1].score).toBe(-1);
    // With stale scores this was a 4-way tie.
    expect(next.winnerIds).toEqual([0]);
  });

  it('gives +15 without the +5 when the last piece is not the single square', () => {
    const s = stateWith(['P2'], ['P1'], false);
    const next = reducer(s, {
      type: 'PLACE',
      pid: 0,
      pieceId: 'P2',
      shape: [[1, 1]],
      at: { x: 0, y: 0 },
    });
    expect(next.players[0].score).toBe(15);
    expect(next.winnerIds).toEqual([0]);
  });

  it('leaves winnerIds null while someone can still move', () => {
    const s = stateWith(['P1', 'P2'], ['P1'], true);
    const next = reducer(s, {
      type: 'PLACE',
      pid: 0,
      pieceId: 'P1',
      shape: [[1]],
      at: { x: 0, y: 0 },
    });
    expect(next.winnerIds).toBeNull();
  });

  it('picks winners when the last active player passes', () => {
    const s = stateWith(['P2'], ['P1'], false);
    const next = reducer(s, { type: 'SKIP', pid: 0 });
    // Seat 0 has 2 squares left, the others 1 each.
    expect(next.winnerIds).toEqual([1, 2, 3]);
  });
});

describe('scoreBreakdown', () => {
  const placed = (player: 0 | 1, pieceId: PieceId) => ({
    player,
    pieceId,
    at: { x: 0, y: 0 },
    shape: [[1]],
  });

  it('counts -1 per square left', () => {
    expect(scoreBreakdown({ id: 0, remaining: ['P1', 'I5'] }, [])).toEqual({
      squaresLeft: 6,
      allPlaced: false,
      monominoLast: false,
      total: -6,
    });
  });

  it("only looks at the player's own last piece for the +5", () => {
    // Seat 0 ended on I5; seat 1 placed the single square after that.
    const history = [placed(0, 'P1'), placed(0, 'I5'), placed(1, 'P1')];
    expect(scoreBreakdown({ id: 0, remaining: [] }, history).total).toBe(15);
    expect(scoreBreakdown({ id: 1, remaining: [] }, history).total).toBe(20);
  });

  it('starts every player at -89', () => {
    expect(
      scoreBreakdown({ id: 0, remaining: [...ALL_PIECE_IDS] }, []).total,
    ).toBe(-89);
  });
});

describe('1 player vs bots dice flow', () => {
  const start = () =>
    reducer(initial, { type: 'START', humans: 1, seed: 'fixed-seed' });

  /** Rolls, and again after every tie, until the order is settled. */
  const settled = () => {
    let s = start();
    while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
    return s;
  };

  it('queues only the human seat to roll', () => {
    const s = start();
    expect(s.meta?.rollPending).toBe(true);
    expect(s.meta?.rollQueue).toEqual([0]);
  });

  it('resolves every roll (bots included) once the human has rolled', () => {
    const s = settled();
    expect(s.meta?.rollPending).toBe(false);
    expect(s.meta?.showedRollOnce).toBe(false);
    expect(s.meta?.lastRoll).toHaveLength(4);
    expect([...(s.meta?.order ?? [])].sort()).toEqual([0, 1, 2, 3]);
    // Rolls are deterministic for a given seed.
    expect(settled().meta?.order).toEqual(s.meta?.order);
  });

  it('re-seats players in roll order once results are acknowledged', () => {
    const rolled = settled();
    const order = rolled.meta!.order!;
    const s = reducer(rolled, { type: 'MARK_ROLL_SHOWN' });

    expect(s.meta?.showedRollOnce).toBe(true);
    expect(s.meta?.order).toBeUndefined();
    expect(s.current).toBe(0);
    expect(s.players.map((p) => p.id)).toEqual([0, 1, 2, 3]);
    expect(s.players.map((p) => p.color)).toEqual([...PLAYER_COLORS]);
    // The human (original seat 0) lands wherever its roll placed it.
    expect(s.players.findIndex((p) => !p.isBot)).toBe(order.indexOf(0));
    expect(s.players.filter((p) => p.isBot)).toHaveLength(3);
  });
});

describe('PLACE guards', () => {
  const place = (
    s: GameState,
    over: Partial<{
      pid: 0 | 1 | 2 | 3;
      pieceId: string;
      shape: number[][];
    }> = {},
    at = { x: 0, y: 0 },
  ) =>
    reducer(s, {
      type: 'PLACE',
      pid: 0,
      pieceId: 'P1',
      shape: [[1]],
      at,
      ...over,
    });

  const fresh = () => stateWith(['P1', 'P2'], ['P1'], true);

  it('accepts a legal first move', () => {
    expect(place(fresh()).history).toHaveLength(1);
  });

  it.each([
    ['not your turn', (s: GameState) => place(s, { pid: 1 })],
    ['piece not in hand', (s: GameState) => place(s, { pieceId: 'I3' })],
    ['unknown piece id', (s: GameState) => place(s, { pieceId: 'ZZ' })],
    [
      'shape is not that piece',
      (s: GameState) => place(s, { shape: [[1, 1]] }),
    ],
    ['empty shape', (s: GameState) => place(s, { shape: [] })],
    ['ragged shape', (s: GameState) => place(s, { shape: [[1], []] })],
    ['misses own corner', (s: GameState) => place(s, {}, { x: 5, y: 5 })],
    ['off the board', (s: GameState) => place(s, {}, { x: -1, y: 0 })],
  ])('rejects: %s', (_label, act) => {
    const s = fresh();
    expect(act(s)).toBe(s);
  });

  it('rejects moves during the dice roll and after game over', () => {
    const rolling = { ...fresh(), meta: { rollPending: true } };
    expect(place(rolling)).toBe(rolling);
    const resultsUp = {
      ...fresh(),
      meta: { lastRoll: [], showedRollOnce: false },
    };
    expect(place(resultsUp)).toBe(resultsUp);
    const over: GameState = { ...fresh(), winnerIds: [0] };
    expect(place(over)).toBe(over);
  });

  it('rejects a player who has already passed', () => {
    const s = fresh();
    s.players[0] = { ...s.players[0], active: false };
    expect(place(s)).toBe(s);
  });
});

describe('SKIP', () => {
  it('ignores a skip for someone whose turn it is not', () => {
    const s = stateWith(['P1'], ['P1'], true);
    expect(reducer(s, { type: 'SKIP', pid: 2 })).toBe(s);
  });

  it('passes the turn over seats that are already out', () => {
    const s = stateWith(['P1'], ['P1'], true);
    s.players[1] = { ...s.players[1], active: false };
    const next = reducer(s, { type: 'SKIP', pid: 0 });
    expect(next.players[0].active).toBe(false);
    expect(next.current).toBe(2);
    expect(next.winnerIds).toBeNull();
  });
});

describe('HUD shapes pass the orientation guard', () => {
  // The palette hands out ORIENTATIONS[id][0]; the HUD then rotates/flips it.
  // Every reachable shape must be one PLACE accepts, or humans can't move.
  it.each(ALL_PIECE_IDS)(
    '%s: every rotate/flip combo is a known orientation',
    (id) => {
      const same = (a: number[][], b: number[][]) =>
        JSON.stringify(a) === JSON.stringify(b);
      let shape = ORIENTATIONS[id][0];
      for (let flips = 0; flips < 2; flips++) {
        for (let turns = 0; turns < 4; turns++) {
          expect(ORIENTATIONS[id].some((o) => same(o, shape))).toBe(true);
          shape = rotate90(shape);
        }
        shape = flipH(shape);
      }
    },
  );
});

/** START a hot-seat match, roll everyone and re-seat: nothing played yet. */
function afterRoll(from: GameState = initial): GameState {
  let s = reducer(from, { type: 'START', humans: 4, seed: 'save-seed' });
  while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
  return reducer(s, { type: 'MARK_ROLL_SHOWN' });
}

/** The same with Blue's first move down. */
function midGame(): GameState {
  return reducer(afterRoll(), {
    type: 'PLACE',
    pid: 0,
    pieceId: 'P1',
    shape: [[1]],
    at: { x: 0, y: 0 },
  });
}

const hydrate = (payload: unknown) =>
  reducer(initial, { type: 'HYDRATE', payload });

describe('saved games (HYDRATE)', () => {
  it('round-trips a mid-game save through JSON', () => {
    const saved = midGame();
    expect(saved.history).toHaveLength(1);
    const s = hydrate(JSON.parse(JSON.stringify(saved)));

    expect(s.board).toEqual(saved.board);
    expect(s.history).toEqual(saved.history);
    expect(s.current).toBe(saved.current);
    expect(s.players).toEqual(saved.players);
    expect(s.meta?.showedRollOnce).toBe(true);
    expect(isResumable(s)).toBe(true);
  });

  it('keeps how the bots play, and drops a level it does not know', () => {
    const started = reducer(initial, {
      type: 'START',
      humans: 1,
      botLevel: 'hard',
    });
    expect(started.meta?.botLevel).toBe('hard');
    const save = (botLevel: string) => ({
      ...midGame(),
      meta: { ...midGame().meta, botLevel },
    });
    expect(hydrate(save('easy')).meta?.botLevel).toBe('easy');
    expect(hydrate(save('brutal')).meta?.botLevel).toBeUndefined();
  });

  it('moves names with their players, and saves them', () => {
    const names = ['Ama', 'Kofi', 'Esi', 'Yaw'];
    let s = reducer(initial, { type: 'START', humans: 4, seed: 'n', names });
    while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
    const order = s.meta!.order!;
    s = reducer(s, { type: 'MARK_ROLL_SHOWN' });
    const seated = order.map((seat) => names[seat]);
    expect(s.players.map((p) => p.name)).toEqual(seated);

    const saved = JSON.parse(JSON.stringify(s));
    saved.players[1].name = { not: 'a name' };
    saved.players[2].name = 'x'.repeat(500);
    expect(hydrate(saved).players.map((p) => p.name)).toEqual([
      seated[0],
      undefined,
      'x'.repeat(12),
      seated[3],
    ]);
  });

  it('never replaces a match that has already started', () => {
    const started = afterRoll();
    expect(reducer(started, { type: 'HYDRATE', payload: midGame() })).toBe(
      started,
    );
  });

  it('goes back to a save that loads during the dice roll', () => {
    const rolling = reducer(initial, { type: 'START', humans: 1 });
    const s = reducer(rolling, { type: 'HYDRATE', payload: midGame() });
    expect(s.meta?.matchId).toBe(rolling.meta?.matchId);
    expect(s.meta?.rollPending).toBe(true);
    const back = reducer(s, { type: 'CANCEL_ROLL' });
    expect(back.history).toHaveLength(1);
    expect(isResumable(back)).toBe(true);
  });

  it('ignores a save made during the dice roll', () => {
    const rolling = reducer(initial, { type: 'START', humans: 4 });
    expect(hydrate(rolling)).toBe(initial);
    const resultsUp = reducer(rolling, { type: 'HUMAN_ROLL' });
    expect(
      hydrate({
        ...resultsUp,
        meta: { ...resultsUp.meta, rollPending: false, lastRoll: [] },
      }),
    ).toBe(initial);
  });

  it.each([null, 'junk', 42, {}, { players: [1, 2, 3] }])(
    'rejects a non-save: %p',
    (payload) => {
      expect(hydrate(payload)).toBe(initial);
    },
  );

  it('clamps tampered values instead of trusting them', () => {
    const saved = JSON.parse(JSON.stringify(midGame()));
    saved.board[5][5] = -1;
    saved.board[5][6] = 1.5;
    saved.board[5][7] = 9;
    saved.board[5][8] = '2';
    saved.current = -1;
    saved.winnerIds = ['x', NaN, 7];
    saved.players[1].remaining = ['I5', 'I5', 'nope'];
    saved.meta.order = [3, 2, 1, 0];
    saved.meta.rolls = [{ id: 0, value: 6 }];
    saved.history.push({
      player: 2,
      pieceId: 'I3',
      at: { x: 1, y: 1 },
      shape: [[2, 2]],
    });
    saved.history.push({
      player: 5,
      pieceId: 'I3',
      at: { x: 1, y: 1 },
      shape: [[1]],
    });

    const s = hydrate(saved);
    expect(s.board[5].slice(5, 9)).toEqual([null, null, null, null]);
    expect(s.current).toBe(0);
    expect(s.winnerIds).toBeNull();
    expect(s.players[1].remaining).toEqual(['I5']);
    expect(s.meta?.order).toBeUndefined();
    expect(s.meta?.rolls).toBeUndefined();
    expect(s.history).toHaveLength(1);
  });

  it('works out winners from the rules, not from the save', () => {
    // Saved as finished with a made-up winner, but seat 0 can still move.
    const saved = JSON.parse(JSON.stringify(midGame()));
    saved.winnerIds = [3];
    expect(hydrate(saved).winnerIds).toBeNull();

    // A finished game gets its winners recomputed with current scoring.
    const over = JSON.parse(JSON.stringify(stateWith(['P2'], ['P1'], false)));
    over.players[0].active = false;
    over.winnerIds = [0];
    over.meta = { showedRollOnce: true };
    expect(hydrate(over).winnerIds).toEqual([1, 2, 3]);
  });

  it('keeps a voluntary pass across resume', () => {
    let s = midGame();
    s = reducer(s, { type: 'SKIP', pid: s.current });
    const passed = s.players.findIndex((p) => !p.active);
    expect(passed).toBeGreaterThanOrEqual(0);
    const resumed = hydrate(JSON.parse(JSON.stringify(s)));
    expect(resumed.players[passed].active).toBe(false);
  });
});

describe('isResumable', () => {
  it('is true from the end of the roll until game over', () => {
    expect(isResumable(initial)).toBe(false);
    expect(isResumable(reducer(initial, { type: 'START', humans: 4 }))).toBe(
      false,
    );
    expect(isResumable({ ...midGame(), winnerIds: [0] })).toBe(false);
    expect(isResumable(afterRoll())).toBe(true);
    expect(isResumable(midGame())).toBe(true);
  });
});

describe('CANCEL_ROLL', () => {
  it('brings back the match a new game would have replaced', () => {
    const old = midGame();
    let s = reducer(old, { type: 'START', humans: 1 });
    expect(reducer(s, { type: 'CANCEL_ROLL' })).toBe(old);
    // Also from the results, the last step before play.
    while (s.meta?.rollPending) s = reducer(s, { type: 'HUMAN_ROLL' });
    expect(reducer(s, { type: 'CANCEL_ROLL' })).toBe(old);
  });

  it('goes back to nothing when there was no match to keep', () => {
    const over = { ...midGame(), winnerIds: [0 as const] };
    for (const from of [initial, over]) {
      const s = reducer(from, { type: 'START', humans: 1 });
      expect(reducer(s, { type: 'CANCEL_ROLL' })).toBe(initial);
    }
  });

  it('does nothing once play has started, when the old match is gone', () => {
    const s = afterRoll(midGame());
    expect(s.meta?.previous).toBeUndefined();
    expect(reducer(s, { type: 'CANCEL_ROLL' })).toBe(s);
  });
});

describe('START for a room online', () => {
  const start = (humans: PlayerId[]) =>
    reducer(initial, {
      type: 'START',
      humans,
      seed: 'room',
      names: ['Ama', 'gone', 'Kofi', 'Esi'],
    });

  it('puts bots in the seats nobody took', () => {
    const { players, meta } = start([0, 2]);
    expect(players.map((p) => p.isBot)).toEqual([false, true, false, true]);
    expect(players.map((p) => p.name)).toEqual([
      'Ama',
      undefined,
      'Kofi',
      undefined,
    ]);
    expect(meta?.rollQueue).toEqual([0, 2]);
    expect(meta?.botLevel).toBe('normal');
  });

  it('has no level without bots', () => {
    expect(start([0, 1, 2, 3]).meta?.botLevel).toBeUndefined();
  });
});
