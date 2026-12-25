import { botMove } from '../../bots';
import { initial, inPreGame, reducer } from '../../state/reducer';
import type { GameState } from '../../types';
import { Replay } from './replay';

/** Seats 0 and 2 are people. */
const start = (seed: string): GameState => {
  const s = reducer(initial, {
    type: 'START',
    humans: [0, 2],
    seed,
    names: [],
  });
  return { ...s, meta: { ...s.meta, matchId: seed } };
};
const roll = (s: GameState) => reducer(s, { type: 'HUMAN_ROLL' });

/** As the server does: past the dice, then `moves` moves. */
function played(seed: string, moves: number) {
  let s = start(seed);
  while (s.meta?.rollPending) s = roll(s);
  const states = [reducer(s, { type: 'MARK_ROLL_SHOWN' })];
  while (states.length <= moves) states.push(move(states[states.length - 1]));
  return states;
}
const action = (s: GameState) =>
  ({ type: 'PLACE', pid: s.current, ...botMove(s, s.current)! }) as const;
const move = (s: GameState) => reducer(s, action(s));

let seen: GameState[];
let replay: Replay;
const now = () => seen[seen.length - 1];

beforeEach(() => {
  jest.useFakeTimers();
  seen = [];
  replay = new Replay((s) => seen.push(s));
});
afterEach(() => jest.useRealTimers());

it('shows moves that come at once one after the other', () => {
  const states = played('a', 4);
  states.forEach((s) => replay.receive(s));
  expect(now().history).toHaveLength(0);
  const counts = new Set<number>();
  for (let t = 0; t < 8000; t += 100) {
    jest.advanceTimersByTime(100);
    counts.add(now().history.length);
  }
  expect([...counts]).toEqual(expect.arrayContaining([1, 2, 3, 4]));
  expect(now()).toBe(states[4]);
});

it.each(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])(
  'shows the order the server came to, then waits (%s)',
  (seed) => {
    const [live, first] = played(seed, 1);
    replay.receive(start(seed));
    replay.receive(live);
    replay.receive(first);
    jest.advanceTimersByTime(20_000);
    expect(inPreGame(now())).toBe(true);
    expect(now().meta?.rollPending).toBe(false);
    expect(now().meta?.rolls).toEqual(live.meta?.rolls);
    replay.begin();
    expect(now().players).toEqual(live.players);
    jest.advanceTimersByTime(5000);
    expect(now().history).toHaveLength(1);
  },
);

describe('the player’s own move', () => {
  it('shows at once, and stays as it is when the server agrees', () => {
    const [live] = played('a', 0);
    replay.receive(live);
    replay.act(action(live), () => true);
    const mine = now();
    expect(mine.history).toHaveLength(1);
    replay.receive(JSON.parse(JSON.stringify(move(live))));
    jest.advanceTimersByTime(5000);
    expect(now()).toBe(mine); // or its flight would be cut short
  });

  it('isn’t shown when it can’t be sent, and is taken back when lost', () => {
    const [live] = played('a', 0);
    replay.receive(live);
    replay.act(action(live), () => false);
    expect(now()).toBe(live);
    replay.act(action(live), () => true);
    replay.receive(live);
    expect(now()).toBe(live);
  });

  it('gives way to what a bot has played instead', () => {
    const [live] = played('a', 0);
    replay.receive(live);
    replay.act(action(live), () => true);
    const { pieceId, shape, at } = botMove(
      live,
      live.current,
      'easy',
      () => 0,
    )!;
    let other = reducer(live, {
      type: 'PLACE',
      pid: live.current,
      pieceId,
      shape,
      at,
    });
    if (other.history[0].pieceId === now().history[0].pieceId)
      other = reducer(live, {
        type: 'PLACE',
        pid: live.current,
        pieceId: 'P1',
        shape: [[1]],
        at: { x: 0, y: 0 },
      });
    replay.receive(other);
    expect(now()).toBe(other);
  });
});

it('says who a bot plays for, without touching the board', () => {
  const states = played('a', 2);
  replay.receive(states[2]);
  const players = states[2].players.map((p) => ({ ...p, isBot: true }));
  replay.receive({ ...states[2], history: [...states[2].history], players });
  expect(now().players.every((p) => p.isBot)).toBe(true);
  expect(now().history).toBe(states[2].history);
});

it('hurries, and starts afresh with another match', () => {
  const states = played('a', 10);
  states.forEach((s) => replay.receive(s));
  replay.hurry();
  jest.advanceTimersByTime(1500);
  expect(now()).toBe(states[10]);
  const next = start('b');
  replay.receive(next);
  expect(now()).toBe(next);
});
