import {
  FRAME_RATE,
  hop,
  throwDie,
  topFace,
  type DieThrow,
  type Place,
} from './dicePhysics';

/** Small seeded generator, so a failing throw can be reproduced. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FROM: Place = [-1.4, 2.5];
const TO: Place = [-2.8, -0.6];
const throws: { value: number; roll: DieThrow }[] = Array.from(
  { length: 120 },
  (_, i) => ({
    value: (i % 6) + 1,
    roll: throwDie((i % 6) + 1, FROM, TO, seeded(i)),
  }),
);

describe('throwDie', () => {
  it('always goes from its place to the other, the rolled value on top', () => {
    for (const { value, roll } of throws) {
      const last = roll.frames[roll.frames.length - 1];
      const top = topFace(last.rot);
      expect(top.face).toBe(value);
      expect(top.upness).toBeCloseTo(1, 5);
      expect(last.pos[0]).toBeCloseTo(TO[0], 5);
      expect(last.pos[1]).toBeCloseTo(0.5, 5);
      expect(last.pos[2]).toBeCloseTo(TO[1], 5);
      expect(roll.frames[0].pos).toEqual([FROM[0], 0.5, FROM[1]]);
    }
  });

  it('really tumbles, and settles in a reasonable time', () => {
    for (const { roll } of throws) {
      const seconds = roll.frames.length / FRAME_RATE;
      expect(seconds).toBeGreaterThan(0.8);
      expect(seconds).toBeLessThanOrEqual(3.2);
      expect(roll.hits.length).toBeGreaterThan(0);
      const tops = new Set(roll.frames.map((f) => topFace(f.rot).face));
      expect(tops.size).toBeGreaterThan(2);
    }
  });

  it('knocks on the board during the throw, some harder than others', () => {
    for (const { roll } of throws)
      for (const { at, force } of roll.hits) {
        expect(roll.frames[at]).toBeDefined();
        expect(force).toBeGreaterThan(0);
        expect(force).toBeLessThanOrEqual(1);
      }
    const forces = throws.flatMap((t) => t.roll.hits.map((h) => h.force));
    expect(Math.min(...forces)).toBeLessThan(0.2);
    expect(Math.max(...forces)).toBeGreaterThan(0.8);
  });

  it('moves smoothly and never sinks into the board', () => {
    for (const { roll } of throws) {
      roll.frames.forEach((f, i) => {
        expect(f.pos[1]).toBeGreaterThan(0.45);
        if (i === 0) return;
        const p = roll.frames[i - 1].pos;
        const step = Math.hypot(...f.pos.map((c, k) => c - p[k]));
        expect(step).toBeLessThan(0.35);
      });
    }
  });

  it('starts at rest without giving the result away', () => {
    // The face shown before the throw must vary for the same result.
    const before = throws
      .filter((t) => t.value === 6)
      .map((t) => topFace(t.roll.frames[0].rot));
    expect(new Set(before.map((b) => b.face)).size).toBeGreaterThan(2);
    before.forEach((b) => expect(b.upness).toBeCloseTo(1, 5));
  });

  it('is picked up from where it lies and set down ready for a new throw', () => {
    const lying = throws[0].roll.frames[throws[0].roll.frames.length - 1];
    const ready = throws[1].roll.frames[0];
    const frames = hop(lying, ready);
    expect(frames[0].pos).toEqual(lying.pos);
    expect(frames[frames.length - 1]).toBe(ready);
  });
});
