import { dragLift, ghostCovers, ghostTopLeft } from './hudUtils';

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
