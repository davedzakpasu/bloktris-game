import type { Placement } from '../placements';
import {
  cornerSpot,
  dragLift,
  firstSpot,
  ghostCovers,
  ghostTopLeft,
  turnSpot,
} from './hudUtils';

const L: number[][] = [
  [1, 0],
  [1, 0],
  [1, 1],
];

describe('ghostTopLeft', () => {
  it('centres the shape on the pointed cell', () => {
    // 3 tall, 2 wide: the centre cell is (0, 1) of the shape.
    expect(ghostTopLeft(L, 10.5 * 20, 10.5 * 20, 20)).toEqual({ x: 10, y: 9 });
  });

  it('keeps the shape on the board', () => {
    expect(ghostTopLeft(L, 0, 0, 20)).toEqual({ x: 0, y: 0 });
    expect(ghostTopLeft(L, 399, 399, 20)).toEqual({ x: 18, y: 17 });
  });
});

describe('dragLift', () => {
  it('lifts the preview so it ends a cell above the finger', () => {
    expect(dragLift(L, 20)).toBe(50); // half its 3 rows, plus one
  });
});

describe('ghostCovers', () => {
  it('is true only on filled squares of the preview', () => {
    const at = { x: 4, y: 4 };
    expect(ghostCovers(L, at, 4, 4)).toBe(true);
    expect(ghostCovers(L, at, 5, 6)).toBe(true);
    expect(ghostCovers(L, at, 5, 4)).toBe(false); // empty corner of the L
    expect(ghostCovers(L, at, 9, 9)).toBe(false); // off the shape
  });
});

describe('holding a piece', () => {
  // The L fits at two places as it is, and at one lying down.
  const lying = [
    [1, 1, 1],
    [1, 0, 0],
  ];
  const fits: Placement[] = [
    { pieceId: 'L4', shape: L, at: { x: 2, y: 2 } },
    { pieceId: 'L4', shape: L, at: { x: 12, y: 9 } },
    { pieceId: 'L4', shape: lying, at: { x: 2, y: 2 } },
  ];
  const corners = [
    { x: 2, y: 2 },
    { x: 12, y: 9 },
  ];

  it('shows up on the fit nearest the middle, as it lies in the tray', () => {
    expect(firstSpot(fits, L)).toMatchObject({ shape: L, at: { x: 12, y: 9 } });
  });

  it('keeps its corner when turned, or goes to the nearest fit', () => {
    const held = { shape: L, at: { x: 2, y: 2 } };
    expect(turnSpot(held, lying, fits, corners).at).toEqual({ x: 2, y: 2 });
    const far = { shape: L, at: { x: 12, y: 9 } };
    expect(turnSpot(far, lying, fits, corners).at).toEqual({ x: 2, y: 2 });
  });

  it('turns on the spot when it fits nowhere that way round', () => {
    const upright = [[1], [1]];
    const held = { shape: L, at: { x: 18, y: 17 } };
    const { shape, at } = turnSpot(held, upright, fits, corners);
    expect(shape).toBe(upright);
    expect(at.x).toBeLessThanOrEqual(19);
  });

  it('goes to the corner tapped, turned if it has to be', () => {
    const only = fits.slice(1);
    const held = { shape: L, at: { x: 12, y: 9 } };
    expect(cornerSpot(held, { x: 2.5, y: 2.4 }, only, corners)).toMatchObject({
      shape: lying,
      at: { x: 2, y: 2 },
    });
    expect(cornerSpot(held, { x: 6, y: 6 }, only, corners)).toBeNull();
  });
});
