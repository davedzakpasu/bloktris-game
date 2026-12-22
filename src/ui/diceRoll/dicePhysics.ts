/**
 * A die thrown on a table: a small rigid-body simulation of one cube, run
 * ahead of time and played back by RollingDie.
 *
 * The throw is random but the result isn't (the reducer's seeded roll decides
 * it), so the cube is simulated first and its faces are numbered afterwards:
 * whichever side ends up on top is the one that carries the rolled value.
 *
 * Units: the die's edge is 1. y points up, the table is y = 0.
 */

export type Vec3 = [number, number, number];
/** Unit quaternion, w first. */
export type Quat = [number, number, number, number];
export type DieFrame = { pos: Vec3; rot: Quat };
export type DieThrow = {
  /** Poses at FRAME_RATE; the first is the die at rest before the throw. */
  frames: DieFrame[];
  /** Frames where the die knocks on the table, for haptics. */
  hits: number[];
};

export const FRAME_RATE = 60;

/** Outward direction of each face. Opposite faces add up to 7. */
export const FACE_NORMALS: Record<number, Vec3> = {
  1: [0, 1, 0],
  2: [0, 0, 1],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  5: [0, 0, -1],
  6: [0, -1, 0],
};

const HALF = 0.5;
const GRAVITY = 34;
const RESTITUTION = 0.42;
const FRICTION = 0.45;
const INV_INERTIA = 6; // a unit cube of mass 1 has inertia 1/6 on every axis
const SUBSTEPS = 6;
const DT = 1 / (FRAME_RATE * SUBSTEPS);
const MAX_FRAMES = FRAME_RATE * 3;
const SETTLE_FRAMES = 6; // eases out the last fraction of a degree
const HIT_SPEED = 3; // slower contacts are too soft to feel

/** Invisible walls that keep the die inside the tray. */
export const WALL_X = 1.75;
export const WALL_Z = 1.1;

const PLANES: { n: Vec3; d: number }[] = [
  { n: [0, 1, 0], d: 0 },
  { n: [1, 0, 0], d: -WALL_X },
  { n: [-1, 0, 0], d: -WALL_X },
  { n: [0, 0, 1], d: -WALL_Z },
  { n: [0, 0, -1], d: -WALL_Z },
];

const CORNERS: Vec3[] = [-HALF, HALF].flatMap((x) =>
  [-HALF, HALF].flatMap((y) => [-HALF, HALF].map((z): Vec3 => [x, y, z])),
);

// ---------- vector and quaternion maths ----------

export const dot = (a: Vec3, b: Vec3) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** a + b·k */
export const addScaled = (a: Vec3, b: Vec3, k: number): Vec3 => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];

const mulQuat = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
const normQuat = (q: Quat): Quat => {
  const l = Math.hypot(...q);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
const axisAngle = (axis: Vec3, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [Math.cos(angle / 2), axis[0] * s, axis[1] * s, axis[2] * s];
};
/** The shortest rotation taking unit vector `a` to `b`. */
const quatBetween = (a: Vec3, b: Vec3): Quat => {
  const c = dot(a, b);
  if (c < -0.9999) {
    // Opposite: half a turn about any perpendicular axis.
    return axisAngle(Math.abs(a[0]) > 0.5 ? [0, 1, 0] : [1, 0, 0], Math.PI);
  }
  const axis = cross(a, b);
  return normQuat([1 + c, axis[0], axis[1], axis[2]]);
};
/** Normalised lerp: fine for the tiny angles it is used on. */
const nlerp = (a: Quat, b: Quat, t: number): Quat => {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return normQuat(a.map((v, i) => v + (b[i] * s - v) * t) as Quat);
};
export const rotate = (q: Quat, v: Vec3): Vec3 => {
  const u: Vec3 = [q[1], q[2], q[3]];
  const t = cross(u, v).map((c) => c * 2) as Vec3;
  return addScaled(addScaled(v, t, q[0]), cross(u, t), 1);
};

const UP: Vec3 = [0, 1, 0];
const FACES = Object.entries(FACE_NORMALS).map(
  ([face, n]) => [Number(face), n] as const,
);

/** The face pointing most nearly up in this pose, and how squarely (1 = flat). */
export function topFace(rot: Quat): { face: number; upness: number } {
  let best = { face: 1, upness: -1 };
  for (const [face, n] of FACES) {
    const upness = dot(rotate(rot, n), UP);
    if (upness > best.upness) best = { face, upness };
  }
  return best;
}

// ---------- simulation ----------

function simulate(rand: () => number): DieThrow | null {
  const spread = (k: number) => (rand() * 2 - 1) * k;

  // At rest mid-tray, then flicked up with a spin.
  let pos: Vec3 = [spread(0.25), HALF, spread(0.15)];
  let rot = axisAngle(UP, 0.35 + rand() * 0.9);
  let vel: Vec3 = [spread(3.2), 10.5 + rand() * 0.8, spread(1.6)];
  // Mostly end over end: spinning flat like a top looks weak.
  const heading = rand() * Math.PI * 2;
  const tumble = 13 + rand() * 6;
  let spin: Vec3 = [
    Math.cos(heading) * tumble,
    spread(5),
    Math.sin(heading) * tumble,
  ];

  const frames: DieFrame[] = [{ pos, rot }];
  const hits: number[] = [];
  let still = 0;

  while (frames.length < MAX_FRAMES) {
    let hardest = 0;
    for (let s = 0; s < SUBSTEPS; s++) {
      vel = [vel[0], vel[1] - GRAVITY * DT, vel[2]];
      const arms = CORNERS.map((c) => rotate(rot, c));
      let push: Vec3 = [0, 0, 0];

      // A few passes, so corners touching together share the load.
      for (let pass = 0; pass < 4; pass++) {
        for (const { n, d } of PLANES) {
          for (const r of arms) {
            const depth = d - dot(n, addScaled(pos, r, 1));
            if (depth < 0) continue;
            const v = addScaled(vel, cross(spin, r), 1);
            const vn = dot(v, n);
            if (pass === 0 && depth > 0.002) {
              const fix = depth * 0.15;
              if (dot(push, n) < fix) push = addScaled(push, n, fix);
            }
            if (vn >= 0) continue;
            hardest = Math.max(hardest, -vn);

            const arm = cross(r, n);
            const bounce = pass === 0 && vn < -1 ? RESTITUTION : 0;
            const j = (-(1 + bounce) * vn) / (1 + INV_INERTIA * dot(arm, arm));
            vel = addScaled(vel, n, j);
            spin = addScaled(spin, arm, j * INV_INERTIA);

            // Friction opposes the slide, up to its Coulomb limit.
            const slide = addScaled(v, n, -vn);
            const speed = Math.hypot(...slide);
            if (speed < 1e-6) continue;
            const t = slide.map((c) => -c / speed) as Vec3;
            const tArm = cross(r, t);
            const jt = Math.min(
              FRICTION * j,
              speed / (1 + INV_INERTIA * dot(tArm, tArm)),
            );
            vel = addScaled(vel, t, jt);
            spin = addScaled(spin, tArm, jt * INV_INERTIA);
          }
        }
      }

      pos = addScaled(addScaled(pos, vel, DT), push, 1);
      const w = Math.hypot(...spin);
      if (w > 1e-6) {
        const axis = spin.map((c) => c / w) as Vec3;
        rot = normQuat(mulQuat(axisAngle(axis, w * DT), rot));
      }
    }
    if (hardest > HIT_SPEED) hits.push(frames.length);
    frames.push({ pos, rot });

    const slow = Math.hypot(...vel) < 0.35 && Math.hypot(...spin) < 0.6;
    still = slow && topFace(rot).upness > 0.995 ? still + 1 : 0;
    if (still >= 3) {
      // Lay it exactly flat.
      const up = rotate(rot, FACE_NORMALS[topFace(rot).face]);
      const flat = mulQuat(quatBetween(up, UP), rot);
      const from = frames[frames.length - 1];
      for (let i = 1; i <= SETTLE_FRAMES; i++) {
        const t = i / SETTLE_FRAMES;
        frames.push({
          pos: [
            from.pos[0],
            from.pos[1] + (HALF - from.pos[1]) * t,
            from.pos[2],
          ],
          rot: nlerp(from.rot, flat, t),
        });
      }
      return { frames, hits };
    }
  }
  return null; // still moving, or cocked against a wall
}

/** A random throw that comes to rest with `value` (1–6) on top. */
export function throwDie(
  value: number,
  rand: () => number = Math.random,
): DieThrow {
  let result: DieThrow | null = null;
  for (let tries = 0; !result && tries < 12; tries++) {
    const roll = simulate(rand);
    // Now and then a bounce kills the spin and the die just flops over.
    const tops = new Set(roll?.frames.map((f) => topFace(f.rot).face));
    if (tops.size > 2) result = roll;
  }
  // Practically unreachable; a still die showing the value beats no die.
  result ??= { frames: [{ pos: [0, HALF, 0], rot: [1, 0, 0, 0] }], hits: [] };

  const { frames, hits } = result;
  const landed = topFace(frames[frames.length - 1].rot).face;
  // Turn the numbering, not the motion: a quarter or half turn of the cube
  // onto itself looks the same apart from the pips.
  const renumber = quatBetween(FACE_NORMALS[value], FACE_NORMALS[landed]);
  return {
    hits,
    frames: frames.map((f) => ({ pos: f.pos, rot: mulQuat(f.rot, renumber) })),
  };
}
