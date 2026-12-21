import {
  CellRect,
  homeGrid,
  homePieces,
  menuPanel,
  OPENINGS,
} from './homeLayout';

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

  it('centres the menu panel on whole cells, keeping the grid parity', () => {
    const g = homeGrid(1280, 800); // 29 x 18 cells of 44 px
    const p = menuPanel(g, 300, 400, 12)!;
    expect(p.cols * g.cell).toBeGreaterThanOrEqual(324);
    expect(p.rows * g.cell).toBeGreaterThanOrEqual(424);
    expect(p.col * 2 + p.cols).toBe(g.cols);
    expect(p.row * 2 + p.rows).toBe(g.rows);
    expect(menuPanel(g, 300, 2000, 12)).toBeNull();
  });

  it.each([
    [375, 667, 300, 390],
    [667, 375, 300, 312],
    [768, 1024, 300, 390],
  ])('keeps a cell clear around the menu at %ix%i', (w, h, menuW, menuH) => {
    const g = homeGrid(w, h);
    const panel = menuPanel(g, menuW, menuH, 12) as CellRect;
    expect(panel).not.toBeNull();
    const pieces = homePieces(g.cols, g.rows, panel);
    for (const p of pieces) {
      for (const c of p.cells) {
        const clear =
          c.x < panel.col - 1 ||
          c.x > panel.col + panel.cols ||
          c.y < panel.row - 1 ||
          c.y > panel.row + panel.rows;
        expect(clear).toBe(true);
      }
    }
    // Each corner keeps a prefix of its opening, so it stays legal.
    for (let id = 0; id < 4; id++) {
      const rounds = pieces.filter((p) => p.id === id).map((p) => p.round);
      expect(rounds).toEqual(rounds.map((_, i) => i));
    }
  });

  it('drops nothing when the menu is far from the corners', () => {
    const g = homeGrid(1280, 800);
    const panel = menuPanel(g, 300, 400, 12);
    expect(homePieces(g.cols, g.rows, panel)).toHaveLength(16);
  });
});
