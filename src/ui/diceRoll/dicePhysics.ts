/**
 * A die thrown across the board: a small rigid-body simulation of one cube,
 * run ahead of time and played back by DiceStage.
 *
 * The throw is random but the result isn't (the reducer's seeded roll decides
 * it), so the cube is simulated first and its faces are numbered afterwards:
 * whichever side ends up on top is the one that carries the rolled value.
 *
 * Units: the die's edge is 1. y points up, the board is y = 0 and its middle
 * the origin; z points towards the player.
 */

export type Vec3 = [number, number, number];
/** Unit quaternion, w first. */
export type Quat = [number, number, number, number];
export type DieFrame = { pos: Vec3; rot: Quat };
/** A place on the board: x and z. */
export type Place = [number, number];
/** A knock on the board: its frame, and how hard it is, from 0 to 1. */
export type Hit = { at: number; force: number };
export type DieThrow = {
  /** Poses at FRAME_RATE; the first is the die at rest before the throw. */
  frames: DieFrame[];
  /** Its knocks on the board, for sound and haptics. */
  hits: Hit[];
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
const HARD_SPEED = 14; // about the first landing
/** About how long a throw keeps its speed, in seconds. */
const FLIGHT_S = 0.95;
const HOP_FRAMES = 26;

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

function simulate(rand: () => number, from: Place, to: Place): DieThrow | null {
  const spread = (k: number) => (rand() * 2 - 1) * k;

  // At rest, then flicked up and away with a spin.
  let pos: Vec3 = [from[0], HALF, from[1]];
  let rot = axisAngle(UP, spread(0.2));
  const way: Vec3 = [to[0] - from[0], 0, to[1] - from[1]];
  let vel: Vec3 = [
    way[0] / FLIGHT_S + spread(0.5),
    9.5 + rand() * 1.2,
    way[2] / FLIGHT_S + spread(0.5),
  ];
  // Mostly end over end, the way it goes: spinning flat like a top looks weak.
  const heading = Math.atan2(way[2], way[0]) + Math.PI / 2 + spread(0.6);
  const tumble = 13 + rand() * 6;
  let spin: Vec3 = [
    -Math.cos(heading) * tumble,
    spread(4),
    -Math.sin(heading) * tumble,
  ];

  const frames: DieFrame[] = [{ pos, rot }];
  const hits: Hit[] = [];
  let still = 0;

  while (frames.length < MAX_FRAMES) {
    let hardest = 0;
    for (let s = 0; s < SUBSTEPS; s++) {
      vel = [vel[0], vel[1] - GRAVITY * DT, vel[2]];
      const arms = CORNERS.map((c) => rotate(rot, c));
      let push = 0;

      // A few passes, so corners touching together share the load.
      for (let pass = 0; pass < 4; pass++) {
        for (const r of arms) {
          const depth = -(pos[1] + r[1]);
          if (depth < 0) continue;
          const v = addScaled(vel, cross(spin, r), 1);
          const vn = v[1];
          if (pass === 0 && depth > 0.002) {
            const fix = depth * 0.15;
            push = Math.max(push, fix);
          }
          if (vn >= 0) continue;
          hardest = Math.max(hardest, -vn);

          const arm = cross(r, UP);
          const bounce = pass === 0 && vn < -1 ? RESTITUTION : 0;
          const j = (-(1 + bounce) * vn) / (1 + INV_INERTIA * dot(arm, arm));
          vel = addScaled(vel, UP, j);
          spin = addScaled(spin, arm, j * INV_INERTIA);

          // Friction opposes the slide, up to its Coulomb limit.
          const slide = addScaled(v, UP, -vn);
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

      pos = addScaled(addScaled(pos, vel, DT), UP, push);
      const w = Math.hypot(...spin);
      if (w > 1e-6) {
        const axis = spin.map((c) => c / w) as Vec3;
        rot = normQuat(mulQuat(axisAngle(axis, w * DT), rot));
      }
    }
    if (hardest > HIT_SPEED)
      hits.push({
        at: frames.length,
        force: Math.min(1, (hardest - HIT_SPEED) / (HARD_SPEED - HIT_SPEED)),
      });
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
      return { frames: steer(frames, to, spread(0.12)), hits };
    }
  }
  return null; // still moving
}

/**
 * Bends a throw so that it stops exactly at `to`, turned by `yaw`. The change
 * is spread over the distance travelled, so a die that has stopped never
 * slides or turns.
 */
function steer(frames: DieFrame[], to: Place, yaw: number): DieFrame[] {
  const end = frames[frames.length - 1];
  const run = [0];
  frames.forEach(({ pos }, i) => {
    if (!i) return;
    const last = frames[i - 1].pos;
    run.push(run[i - 1] + Math.hypot(pos[0] - last[0], pos[2] - last[2]));
  });
  const total = run[run.length - 1] || 1;
  const dx = to[0] - end.pos[0];
  const dz = to[1] - end.pos[2];

  // How far a side that faces sideways is from facing straight ahead: at most
  // an eighth of a turn, as the cube has four such sides.
  const side = Object.values(FACE_NORMALS)
    .map((n) => rotate(end.rot, n))
    .find((n) => Math.abs(n[1]) < 0.5)!;
  const quarter = Math.PI / 2;
  const angle = Math.atan2(-side[2], side[0]);
  const turn = yaw + Math.round(angle / quarter) * quarter - angle;

  return frames.map(({ pos, rot }, i) => {
    const k = run[i] / total;
    return {
      pos: [pos[0] + dx * k, pos[1], pos[2] + dz * k],
      rot: normQuat(mulQuat(axisAngle(UP, turn * k), rot)),
    };
  });
}

/** A random throw that comes to rest at `to` with `value` (1–6) on top. */
export function throwDie(
  value: number,
  from: Place,
  to: Place,
  rand: () => number = Math.random,
): DieThrow {
  let result: DieThrow | null = null;
  for (let tries = 0; !result && tries < 12; tries++) {
    const roll = simulate(rand, from, to);
    // Now and then a bounce kills the spin and the die just flops over.
    const tops = new Set(roll?.frames.map((f) => topFace(f.rot).face));
    if (tops.size > 2) result = roll;
  }
  // Practically unreachable; a still die showing the value beats no die.
  result ??= {
    frames: [from, to].map(([x, z]) => ({
      pos: [x, HALF, z],
      rot: [1, 0, 0, 0],
    })),
    hits: [],
  };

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

/** A die picked up from one pose and set down in another, to throw it again. */
export const hop = (from: DieFrame, to: DieFrame): DieFrame[] =>
  Array.from({ length: HOP_FRAMES + 1 }, (_, i) => {
    if (i === HOP_FRAMES) return to;
    const t = i / HOP_FRAMES;
    const k = t * t * (3 - 2 * t);
    const pos = from.pos.map((p, a) => p + (to.pos[a] - p) * k) as Vec3;
    pos[1] += Math.sin(Math.PI * t) * 0.9;
    return { pos, rot: nlerp(from.rot, to.rot, k) };
  });
