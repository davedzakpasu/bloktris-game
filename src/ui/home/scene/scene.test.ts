import { isGameOver } from '../../../rules';
import { besideMenu, mixCamera, overBoard, projector } from './camera';
import { lastJoins, newDemo, playDemoMove } from './demoMatch';
import { boardShapes, flightPose, pieceShapes, resting } from './geometry';

const WINDOW = { width: 1280, height: 800 };
const COLORS = ['#0000ff', '#ffff00', '#ff0000', '#00ff00'];

/** A steady stand-in for Math.random. */
const seeded = () => {
  let n = 1;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};

describe('the camera', () => {
  it('puts the middle of the board where it is told', () => {
    const cam = besideMenu(WINDOW, 400);
    expect(projector(cam)(10, 10, 0)).toEqual([cam.cx, cam.cy]);
  });

  it('draws near things larger, and higher things further up', () => {
    const cam = { ...besideMenu(WINDOW, 400), yaw: 0 };
    const at = projector(cam);
    const width = (y: number) => at(11, y, 0)[0] - at(10, y, 0)[0];
    expect(width(20)).toBeGreaterThan(width(0));
    expect(at(10, 10, 1)[1]).toBeLessThan(at(10, 10, 0)[1]);
  });

  it('shows the whole board from above, on phones and desktops', () => {
    for (const size of [WINDOW, { width: 320, height: 568 }]) {
      const at = projector(mixCamera(besideMenu(size, 0), overBoard(size), 1));
      for (const x of [0, 20]) {
        for (const y of [0, 20]) {
          const [sx, sy] = at(x, y, 0);
          expect(sx).toBeGreaterThanOrEqual(0);
          expect(sx).toBeLessThanOrEqual(size.width);
          expect(sy).toBeGreaterThanOrEqual(0);
          expect(sy).toBeLessThanOrEqual(size.height);
        }
      }
    }
  });
});

describe('the match it plays by itself', () => {
  it('plays to the end by the rules', () => {
    const random = seeded();
    let state = newDemo();
    for (let i = 0; i < 90; i++) {
      const next = playDemoMove(state, random);
      if (next === state) break;
      const { player } = next.history[next.history.length - 1];
      expect(player).toBe(state.current);
      // Every piece but a player's first touches one of their own by a corner.
      expect(lastJoins(next).length > 0).toBe(state.players[player].hasPlayed);
      state = next;
    }
    expect(isGameOver(state.players, state.board)).toBe(true);
    expect(state.history.length).toBeGreaterThan(30);
  });
});

describe('the drawing', () => {
  const at = projector(besideMenu(WINDOW, 400));

  it('keeps a busy board to a few dozen paths', () => {
    let state = newDemo();
    const random = seeded();
    for (let i = 0; i < 40; i++) state = playDemoMove(state, random);
    const shapes = [
      ...boardShapes(at, {
        shadow: '#000000',
        rim: '#222222',
        line: '#111111',
        cell: '#333333',
      }),
      ...pieceShapes(state.history.map(resting), at, COLORS, '#000000'),
    ];
    expect(shapes.length).toBeLessThan(50);
    expect(new Set(shapes.map((s) => s.key)).size).toBe(shapes.length);
    shapes.forEach((s) => expect(s.d).not.toMatch(/NaN|undefined/));
  });

  it('lands a flying piece exactly in its place', () => {
    const move = playDemoMove(newDemo(), seeded()).history[0];
    const { posed, opacity } = flightPose(move, 1);
    expect(opacity).toBe(1);
    const rest = resting(move);
    expect(posed.cells).toEqual(rest.cells);
    for (const k of ['z', 'dx', 'dy', 'yaw'] as const) {
      expect(posed[k]).toBeCloseTo(0);
    }
  });
});
