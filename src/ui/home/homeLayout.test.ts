import { homeGrid, homePieces, OPENINGS } from './homeLayout';

const key = (x: number, y: number) => `${x},${y}`;

describe('home board openings', () => {
  it.each([0, 1, 2, 3])('opening for player %i is a legal start', (i) => {
    const pieces = OPENINGS[i];
    const placed = new Set<string>();
    pieces.forEach((cells, n) => {
      const own = cells.map((c) => key(c.x, c.y));
      own.forEach((k) => expect(placed.has(k)).toBe(false));
      const sides = cells.some((c) =>
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => placed.has(key(c.x + dx, c.y + dy))),
      );
      expect(sides).toBe(false);
      if (n === 0) {
        expect(own).toContain(key(0, 0));
      } else {
        const corner = cells.some((c) =>
          [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ].some(([dx, dy]) => placed.has(key(c.x + dx, c.y + dy))),
        );
        expect(corner).toBe(true);
      }
      own.forEach((k) => placed.add(k));
    });
  });

  it.each([
    [375, 812],
    [1280, 800],
  ])('puts each colour in its own corner at %ix%i', (w, h) => {
    const { cols, rows } = homeGrid(w, h);
    const pieces = homePieces(cols, rows);
    expect(pieces).toHaveLength(16);
    const seen = new Set<string>();
    for (const p of pieces) {
      for (const c of p.cells) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThan(cols);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeLessThan(rows);
        expect(seen.has(key(c.x, c.y))).toBe(false);
        seen.add(key(c.x, c.y));
      }
    }
    const firstOf = (id: number) => pieces.find((p) => p.id === id)!.cells;
    expect(firstOf(0)).toContainEqual({ x: 0, y: 0 });
    expect(firstOf(1)).toContainEqual({ x: cols - 1, y: 0 });
    expect(firstOf(2)).toContainEqual({ x: cols - 1, y: rows - 1 });
    expect(firstOf(3)).toContainEqual({ x: 0, y: rows - 1 });
    // Pieces land round by round in turn order.
    expect(pieces.slice(0, 4).map((p) => p.id)).toEqual([0, 1, 2, 3]);
  });

  it('leaves the corners empty when the window is too small', () => {
    const { cols, rows } = homeGrid(300, 300);
    expect(homePieces(cols, rows)).toEqual([]);
  });

  it('sizes the grid in whole cells inside the window', () => {
    const g = homeGrid(1280, 800);
    expect(g.cell).toBe(44);
    expect(g.cols * g.cell + 2 * g.left).toBeLessThanOrEqual(1280);
    expect(g.rows * g.cell + 2 * g.top).toBeLessThanOrEqual(800);
  });
});
