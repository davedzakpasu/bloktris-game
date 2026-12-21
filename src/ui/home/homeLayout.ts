/**
 * The home screen's backdrop: a board that fills the window, with each
 * colour's opening pieces claiming its own corner (blue top-left, yellow
 * top-right, red bottom-right, green bottom-left, as in a match).
 *
 * Pure layout maths, kept apart from the component so it can be unit-tested.
 */

export type Cell = { x: number; y: number };

/**
 * Two openings, in the top-left corner's own coordinates (x right, y down).
 * Each is legal Blokus: the first piece covers the corner, and every later
 * piece touches an earlier one only corner to corner, never along an edge.
 */
const OPENING_A: Cell[][] = [
  // V5 on the corner
  [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: 2 },
  ],
  // T4 off the V's right tip
  [
    { x: 3, y: 1 },
    { x: 4, y: 1 },
    { x: 5, y: 1 },
    { x: 4, y: 2 },
  ],
  // S4 off the V's bottom tip
  [
    { x: 1, y: 3 },
    { x: 1, y: 4 },
    { x: 2, y: 4 },
    { x: 2, y: 5 },
  ],
  // I3 off the T's right end
  [
    { x: 6, y: 2 },
    { x: 6, y: 3 },
    { x: 6, y: 4 },
  ],
];

const OPENING_B: Cell[][] = [
  // P5 on the corner
  [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 0, y: 2 },
  ],
  // L5 off the P's inner corner
  [
    { x: 2, y: 2 },
    { x: 2, y: 3 },
    { x: 2, y: 4 },
    { x: 2, y: 5 },
    { x: 3, y: 5 },
  ],
  // O4 off the top of the L
  [
    { x: 3, y: 0 },
    { x: 4, y: 0 },
    { x: 3, y: 1 },
    { x: 4, y: 1 },
  ],
  // I4 off the foot of the L
  [
    { x: 4, y: 4 },
    { x: 5, y: 4 },
    { x: 6, y: 4 },
    { x: 7, y: 4 },
  ],
];

/** Swaps x and y: a mirror across the corner's diagonal, still a legal opening. */
const transpose = (opening: Cell[][]): Cell[][] =>
  opening.map((piece) => piece.map(({ x, y }) => ({ x: y, y: x })));

/**
 * Openings by player id, so no two corners look alike: blue A, yellow B,
 * red B across its diagonal, green A across its diagonal.
 */
export const OPENINGS: Cell[][][] = [
  OPENING_A,
  OPENING_B,
  transpose(OPENING_B),
  transpose(OPENING_A),
];

/** Columns and rows an opening covers, in its corner's own coordinates. */
export function openingSpan(opening: Cell[][]): { cols: number; rows: number } {
  const cells = opening.flat();
  return {
    cols: Math.max(...cells.map((c) => c.x)) + 1,
    rows: Math.max(...cells.map((c) => c.y)) + 1,
  };
}

/**
 * True when all four openings fit with at least one empty cell between
 * neighbouring corners (along the top, bottom, left and right edges).
 */
export function openingsFit(cols: number, rows: number): boolean {
  const [tl, tr, br, bl] = OPENINGS.map(openingSpan);
  return (
    tl.cols + tr.cols < cols &&
    bl.cols + br.cols < cols &&
    tl.rows + bl.rows < rows &&
    tr.rows + br.rows < rows
  );
}

export type HomeGrid = {
  cell: number;
  cols: number;
  rows: number;
  /** Offset of the grid inside the window, centring the leftover pixels. */
  left: number;
  top: number;
};

/** Sizes the backdrop grid: whole cells only, about 16 across the short side. */
export function homeGrid(width: number, height: number): HomeGrid {
  const cell = Math.max(
    22,
    Math.min(44, Math.floor(Math.min(width, height) / 16)),
  );
  const cols = Math.max(1, Math.floor(width / cell));
  const rows = Math.max(1, Math.floor(height / cell));
  return {
    cell,
    cols,
    rows,
    left: Math.floor((width - cols * cell) / 2),
    top: Math.floor((height - rows * cell) / 2),
  };
}

/**
 * Moves a top-left opening to player `id`'s corner by mirroring it:
 * 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left.
 */
export function toCorner(
  cells: Cell[],
  id: number,
  cols: number,
  rows: number,
): Cell[] {
  const flipX = id === 1 || id === 2;
  const flipY = id === 2 || id === 3;
  return cells.map(({ x, y }) => ({
    x: flipX ? cols - 1 - x : x,
    y: flipY ? rows - 1 - y : y,
  }));
}

/** A block of whole cells on the grid: its top-left cell and its size. */
export type CellRect = { col: number; row: number; cols: number; rows: number };

/**
 * The panel behind the menu: the smallest block of whole cells that holds a
 * menu of `width`×`height` px plus `pad` px on every side, centred on the
 * grid. Its span keeps the grid's parity (odd in odd, even in even), so the
 * panel is centred exactly like the menu. Null when it doesn't fit the grid.
 */
export function menuPanel(
  grid: Pick<HomeGrid, 'cell' | 'cols' | 'rows'>,
  width: number,
  height: number,
  pad: number,
): CellRect | null {
  const span = (px: number, total: number) => {
    const n = Math.ceil(px / grid.cell);
    return (total - n) % 2 === 0 ? n : n + 1;
  };
  const cols = span(width + 2 * pad, grid.cols);
  const rows = span(height + 2 * pad, grid.rows);
  if (cols > grid.cols || rows > grid.rows) return null;
  return {
    col: (grid.cols - cols) / 2,
    row: (grid.rows - rows) / 2,
    cols,
    rows,
  };
}

/** True when the cell is inside `rect` or touches it, corners included. */
const nextTo = (c: Cell, rect: CellRect) =>
  c.x >= rect.col - 1 &&
  c.x <= rect.col + rect.cols &&
  c.y >= rect.row - 1 &&
  c.y <= rect.row + rect.rows;

export type HomePiece = {
  id: number;
  cells: Cell[];
  /** Position in its corner's opening (0 is the piece on the corner). */
  round: number;
  /** Position in the landing order, over all corners. */
  order: number;
};

/**
 * Every piece on the backdrop, in the order they land: round by round, each
 * round in turn order (blue, yellow, red, green). Corners are left empty when
 * the window is too small for all four openings to fit apart.
 *
 * `keepOut` (the menu's panel) keeps at least one empty cell around it: a
 * corner stops at its first piece that would come closer, since every later
 * piece of an opening may hang off that one.
 */
export function homePieces(
  cols: number,
  rows: number,
  keepOut: CellRect | null = null,
): HomePiece[] {
  if (!openingsFit(cols, rows)) return [];
  const placed = OPENINGS.map((opening, id) => {
    const kept: Cell[][] = [];
    for (const piece of opening) {
      const cells = toCorner(piece, id, cols, rows);
      if (keepOut && cells.some((c) => nextTo(c, keepOut))) break;
      kept.push(cells);
    }
    return kept;
  });
  const pieces: HomePiece[] = [];
  const rounds = Math.max(...OPENINGS.map((o) => o.length));
  for (let round = 0; round < rounds; round++) {
    for (let id = 0; id < 4; id++) {
      const cells = placed[id][round];
      if (!cells) continue;
      pieces.push({ id, cells, round, order: pieces.length });
    }
  }
  return pieces;
}
