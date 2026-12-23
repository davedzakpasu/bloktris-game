import type { PlayerId } from '../types';

/**
 * The pre-game dice roll that decides turn order. Players who tie roll again,
 * and that roll only settles the order between them: two players tied on 6
 * both stay ahead of a 4, whatever they roll next.
 *
 * `rolls[seat]` lists a seat's rolls so far: the first, then one per tie.
 */

const SEATS: PlayerId[] = [0, 1, 2, 3];
/** Only guards against looping forever; ties past this go by seat. */
const MAX_ROUNDS = 50;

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

/** Random numbers (0..1) that are the same every time for the same text. */
export const seededRandom = (text: string) => mulberry32(strToSeed(text));

/**
 * What a seat rolls in a given round (0 = first roll, then one per tie). Fixed
 * by the match's seed, so the die on screen can know where to land before the
 * roll is recorded.
 */
export function rollValue(
  rngSeed: string | undefined,
  seat: PlayerId,
  isBot: boolean,
  round: number,
): number {
  const salt =
    round > 0 ? `TB-${seat}-${round}` : `${isBot ? 'B' : 'H'}-${seat}`;
  return 1 + Math.floor(seededRandom(`${rngSeed}-${salt}`)() * 6);
}

/** Groups of seats whose rolls are the same all the way: they roll again. */
export function tiedGroups(rolls: number[][]): PlayerId[][] {
  const groups = new Map<string, PlayerId[]>();
  for (const seat of SEATS) {
    const key = rolls[seat].join();
    groups.set(key, [...(groups.get(key) ?? []), seat]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** Seats from first to last to play: first roll, then each re-roll. */
export function seatOrder(rolls: number[][]): PlayerId[] {
  return [...SEATS].sort((a, b) => {
    const round = rolls[a].findIndex((v, i) => v !== rolls[b][i]);
    return round < 0 ? a - b : rolls[b][round] - rolls[a][round];
  });
}

/**
 * Once every queued human has rolled: rolls for the bots, and again for tied
 * bots, until the order is settled or a tied human has to roll. In that case
 * `queue` holds the humans to prompt and `ties` who is tied with whom.
 */
export function advanceRolls(
  rngSeed: string | undefined,
  before: number[][],
  isBot: (seat: PlayerId) => boolean,
): { rolls: number[][]; queue: PlayerId[]; ties: PlayerId[][] } {
  const rolls = before.map((r) => [...r]);
  const botRolls = (seat: PlayerId) =>
    rolls[seat].push(rollValue(rngSeed, seat, true, rolls[seat].length));

  SEATS.filter((s) => isBot(s) && !rolls[s].length).forEach(botRolls);

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const ties = tiedGroups(rolls);
    const tied = ties.flat().sort();
    tied.filter(isBot).forEach(botRolls);
    const queue = tied.filter((s) => !isBot(s));
    if (queue.length || !tied.length) return { rolls, queue, ties };
  }
  return { rolls, queue: [], ties: [] };
}
