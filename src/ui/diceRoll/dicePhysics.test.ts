import {
  FRAME_RATE,
  throwDie,
  topFace,
  WALL_X,
  WALL_Z,
  type DieThrow,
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

const throws: { value: number; roll: DieThrow }[] = Array.from(
  { length: 120 },
  (_, i) => ({ value: (i % 6) + 1, roll: throwDie((i % 6) + 1, seeded(i)) }),
);

describe('throwDie', () => {
  it('always lands flat on the table with the rolled value on top', () => {
    for (const { value, roll } of throws) {
      const last = roll.frames[roll.frames.length - 1];
      const top = topFace(last.rot);
      expect(top.face).toBe(value);
      expect(top.upness).toBeCloseTo(1, 5);
      expect(last.pos[1]).toBeCloseTo(0.5, 5);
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

  it('moves smoothly and stays inside the tray', () => {
    for (const { roll } of throws) {
      roll.frames.forEach((f, i) => {
        expect(Math.abs(f.pos[0])).toBeLessThan(WALL_X);
        expect(Math.abs(f.pos[2])).toBeLessThan(WALL_Z);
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
});
