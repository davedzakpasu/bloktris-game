// Generates the BLOKTRIS emblem drafts as SVG, plus a preview sheet.
// Run: node design/logo/build.mjs   (no dependencies)
//
// A draft is a grid of letters: each letter is one piece, '.' or ' ' is empty.
// Every piece sits on one modular grid (1 cell = 100 units). Before writing
// anything the script checks that each piece is a real Blokus piece (1 to 5
// cells, edge-connected; named when it can be), that it has the shape the
// draft says it has, and that different pieces never share a side.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'drafts');

// ---- Colour tokens --------------------------------------------------------
const NAVY = '#071426';
const WORDMARK = '#FFF9EF';
// The app's own player colours (src/ui/theme.ts), seat order blue, yellow, red, green.
const APP = {
  blue: '#3b82f6',
  yellow: '#f59e0b',
  red: '#ef4444',
  green: '#10b981',
};
// The starting palette from the v1.0 brief.
const BRIEF = { yellow: '#FFB900', blue: '#0799F2', purple: '#A934D0' };

// ---- Geometry -------------------------------------------------------------
const CELL = 100;
const GAP = 5; // 5% of a cell between cells of the same piece
const RADIUS = 12; // 12% of a cell

// ---- Blokus piece catalogue (all 21 free polyominoes of 1 to 5 cells) -------
const CATALOGUE = {
  monomino: [[0, 0]],
  domino: [
    [0, 0],
    [1, 0],
  ],
  I3: [
    [0, 0],
    [1, 0],
    [2, 0],
  ],
  V3: [
    [0, 0],
    [0, 1],
    [1, 1],
  ],
  I4: [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
  ],
  L4: [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ],
  T4: [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ],
  S4: [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
  ],
  O4: [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ],
  F5: [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
    [1, 2],
  ],
  I5: [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
  ],
  L5: [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 3],
  ],
  N5: [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
    [3, 1],
  ],
  P5: [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
    [0, 2],
  ],
  T5: [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
    [1, 2],
  ],
  U5: [
    [0, 0],
    [2, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
  V5: [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
    [2, 2],
  ],
  W5: [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
  ],
  plus5: [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 1],
    [1, 2],
  ], // the "X" pentomino: a + shape
  Y5: [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [1, 1],
  ],
  Z5: [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [2, 2],
  ],
};

const normalize = (cells) => {
  const mx = Math.min(...cells.map(([x]) => x));
  const my = Math.min(...cells.map(([, y]) => y));
  return cells
    .map(([x, y]) => [x - mx, y - my])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
};
const orientations = (cells) => {
  const out = new Set();
  let s = cells;
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      out.add(normalize(s));
      s = s.map(([x, y]) => [y, -x]);
    }
    s = s.map(([x, y]) => [-x, y]);
  }
  return out;
};
const NAME_OF = new Map();
for (const [name, cells] of Object.entries(CATALOGUE))
  for (const o of orientations(cells)) NAME_OF.set(o, name);
const shapeName = (cells) => NAME_OF.get(normalize(cells));

const shifted = ({ cells, offset = [0, 0] }) =>
  cells.map(([x, y]) => [x + offset[0], y + offset[1]]);
const touchesSide = (a, b) =>
  a.some(([x, y]) =>
    b.some(([u, v]) => Math.abs(x - u) + Math.abs(y - v) === 1),
  );
const touchesCorner = (a, b) =>
  a.some(([x, y]) =>
    b.some(([u, v]) => Math.abs(x - u) === 1 && Math.abs(y - v) === 1),
  );

function validate(draft) {
  for (const p of draft.pieces) {
    const name = shapeName(p.cells);
    if (!name)
      throw new Error(
        `${draft.id}: piece ${p.key} (${p.cells.length} cells) is not a Blokus piece`,
      );
    if (p.shape && p.shape !== name)
      throw new Error(
        `${draft.id}: piece ${p.key} should be ${p.shape} but is ${name}`,
      );
    p.shape = name;
  }
  // Different pieces may meet at a corner, never along a side.
  const ps = draft.pieces;
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++) {
      if (ps[i].offset || ps[j].offset) continue;
      const same = ps[i].color === ps[j].color;
      // Blokus: each colour owns one of each shape...
      if (draft.sameColourRule && same && ps[i].shape === ps[j].shape)
        throw new Error(
          `${draft.id}: two ${ps[i].shape} pieces share a colour`,
        );
      // ...and pieces of one colour only touch corner to corner. Drafts
      // without the colour rule keep every pair of pieces off each other's sides.
      if (
        (same || !draft.sameColourRule) &&
        touchesSide(ps[i].cells, ps[j].cells)
      )
        throw new Error(
          `${draft.id}: ${ps[i].key} and ${ps[j].key} share a side`,
        );
    }
}

// ---- Drafts ---------------------------------------------------------------
// b2 · Wide bowl, the chosen direction, and its refinements.
const B2 = {
  grid: ['A.CC..', 'A.CCC.', 'A....E', 'A.DD.E', 'A....E', '.BBBB.'],
  legend: {
    A: { id: 'blue-stem-i5', color: APP.blue, shape: 'I5' },
    C: { id: 'yellow-cap-p5', color: APP.yellow, shape: 'P5' },
    E: { id: 'red-wall-i3', color: APP.red, shape: 'I3' },
    B: { id: 'green-floor-i4', color: APP.green, shape: 'I4' },
    D: { id: 'yellow-counter-domino', color: APP.yellow, shape: 'domino' },
  },
};
const withCounter = (color, id) => ({
  ...B2.legend,
  D: { ...B2.legend.D, color, id },
});
const B2_DRAFTS = [
  {
    ...B2,
    id: 'b2a-tiles',
    name: 'b2a · Tiles (as chosen)',
    note: 'The b2 you picked, unchanged: every cell is its own rounded tile, 5% gap, 12% radius. Each piece sits near its player’s starting corner on the board (blue left, yellow top right, red right, green bottom).',
  },
  {
    ...B2,
    id: 'b2b-tight',
    name: 'b2b · Tight tiles',
    note: 'Gap cut to 3% and radius to 8%: cells are still countable, but each piece reads as one solid object, so the one-cell gaps that draw the b stand out more against the hairlines inside the pieces.',
    gap: 3,
    radius: 8,
  },
  {
    ...B2,
    id: 'b2c-fused',
    name: 'b2c · Fused pieces',
    note: 'Each piece drawn as one silhouette (rounded outer corners, sharp inner ones). The only gaps left are the b and the corner kisses, so the letter is the strongest figure-ground read of the four. Cells are no longer countable; pieces read by shape.',
    fused: true,
    radius: 16,
  },
  {
    ...B2,
    id: 'b2d-fused-white-counter',
    name: 'b2d · Fused, warm-white counter',
    note: 'b2c with the counter in the wordmark’s warm white instead of a second yellow: each colour now appears once, and the counter becomes a highlight in the bowl that ties the emblem to the wordmark.',
    fused: true,
    radius: 16,
    legend: withCounter(WORDMARK, 'white-counter-domino'),
  },
];

// v2: a lowercase "b" formed by the empty space between corner-touching pieces.
const B_DRAFTS = [
  {
    id: 'b4-knockout',
    name: 'b4 · Knockout',
    note: 'A solid 7 × 7 block of eight Blokus pieces with the b cut out of it, the way the µ is cut out of a disc. Pieces of different colours may share a side; pieces of the same colour only touch at corners (the real Blokus rule), and no colour repeats a shape. An O tetromino fills the counter.',
    grid: [
      'AA.BBBC',
      'DA.BBCC',
      'AA....C',
      'EE.HH.C',
      'EE.HH.F',
      'EG....F',
      'GGGGFFF',
    ],
    legend: {
      A: { id: 'blue-u5', color: APP.blue, shape: 'U5' },
      D: { id: 'yellow-monomino', color: APP.yellow, shape: 'monomino' },
      E: { id: 'red-p5', color: APP.red, shape: 'P5' },
      G: { id: 'green-y5', color: APP.green, shape: 'Y5' },
      F: { id: 'yellow-v5', color: APP.yellow, shape: 'V5' },
      C: { id: 'red-y5', color: APP.red, shape: 'Y5' },
      B: { id: 'green-p5', color: APP.green, shape: 'P5' },
      H: { id: 'blue-o4-counter', color: APP.blue, shape: 'O4' },
    },
    sameColourRule: true,
  },
  {
    id: 'b5-knockout',
    name: 'b5 · Knockout, alternate tiling',
    note: 'Same idea as b4 with a different set of pieces (two L pentominoes, two P pentominoes, a Y, a V, a single square and the O counter).',
    grid: [
      'AA.BBBC',
      'AD.BBCC',
      'AD....C',
      'AD.HH.C',
      'DD.HH.E',
      'FF....E',
      'FFFGEEE',
    ],
    legend: {
      A: { id: 'blue-l5', color: APP.blue, shape: 'L5' },
      D: { id: 'yellow-l5', color: APP.yellow, shape: 'L5' },
      F: { id: 'red-p5', color: APP.red, shape: 'P5' },
      G: { id: 'green-monomino', color: APP.green, shape: 'monomino' },
      E: { id: 'blue-v5', color: APP.blue, shape: 'V5' },
      C: { id: 'yellow-y5', color: APP.yellow, shape: 'Y5' },
      B: { id: 'green-p5', color: APP.green, shape: 'P5' },
      H: { id: 'red-o4-counter', color: APP.red, shape: 'O4' },
    },
    sameColourRule: true,
  },
  {
    id: 'b1-compact',
    name: 'b1 · Compact',
    note: 'Five pieces on a 5 × 6 grid. The empty column is the stem of the b; the empty ring is its bowl; a single square fills the counter. Pieces meet only corner to corner (three kisses).',
    grid: ['A.CCC', 'A.CC.', 'A...E', 'A.D.E', 'A...E', '.BBB.'],
    legend: {
      A: { id: 'stem-i5', color: APP.blue },
      C: { id: 'cap-p5', color: APP.yellow },
      E: { id: 'wall-i3', color: APP.red },
      B: { id: 'floor-i3', color: APP.green },
      D: { id: 'counter-monomino', color: APP.yellow },
    },
  },
  {
    id: 'b3-tail',
    name: 'b3 · Tail',
    note: 'b1 with a heavier base: the floor becomes an N pentomino that steps out to the right, giving the mark a sense of motion (a piece sliding into place).',
    grid: ['A.CCC', 'A.CC.', 'A...E', 'A.D.E', 'A...E', '.BBB.', '...BB'],
    legend: {
      A: { id: 'stem-i5', color: APP.blue },
      C: { id: 'cap-p5', color: APP.yellow },
      E: { id: 'wall-i3', color: APP.red },
      B: { id: 'base-n5', color: APP.green },
      D: { id: 'counter-monomino', color: APP.yellow },
    },
  },
];

// v1: three pentominoes (plus, L, T) in the brief's palette — kept for comparison.
const V1_LEGEND = {
  P: { id: 'plus-piece', color: BRIEF.yellow, shape: 'plus5' },
  L: { id: 'l-piece', color: BRIEF.blue, shape: 'L5' },
  T: { id: 't-piece', color: BRIEF.purple, shape: 'T5' },
};
const V1_DRAFTS = [
  {
    id: 'a-cascade',
    name: 'A · Cascade (v1)',
    note: 'Plus centred on top; L down the left, T on its side at lower right. Pieces meet only corner to corner.',
    grid: ['..P..', '.PPP.', 'L.P..', 'L...T', 'L.TTT', 'LL..T'],
    legend: V1_LEGEND,
  },
  {
    id: 'b-open',
    name: 'B · Open (v1)',
    note: 'Layout A with the L and T eased apart by a quarter cell, so no two pieces touch.',
    grid: ['..P..', '.PPP.', 'L.P..', 'L...T', 'L.TTT', 'LL..T'],
    legend: V1_LEGEND,
    offsets: { L: [-0.25, 0], T: [0.25, 0] },
  },
  {
    id: 'c-pinwheel',
    name: 'C · Pinwheel (v1)',
    note: 'The plus sits top-right and each piece faces the next, eased a quarter cell apart.',
    grid: ['...P.', '..PPP', 'LL.P.', 'L.T..', 'L.TTT', 'L.T..'],
    legend: V1_LEGEND,
    offsets: { P: [0.25, -0.25], L: [-0.25, 0] },
  },
];

function fromGrid(d) {
  const byKey = new Map();
  d.grid.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      if (!d.legend[ch]) throw new Error(`${d.id}: no legend entry for ${ch}`);
      if (!byKey.has(ch))
        byKey.set(ch, { key: ch, ...d.legend[ch], cells: [] });
      byKey.get(ch).cells.push([x, y]);
    }),
  );
  for (const [k, off] of Object.entries(d.offsets ?? {}))
    byKey.get(k).offset = off;
  return { ...d, pieces: [...byKey.values()] };
}

// ---- SVG ------------------------------------------------------------------
function bounds(draft) {
  const all = draft.pieces.flatMap(shifted);
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  return {
    x0: Math.min(...xs) * CELL,
    y0: Math.min(...ys) * CELL,
    x1: (Math.max(...xs) + 1) * CELL,
    y1: (Math.max(...ys) + 1) * CELL,
  };
}

function centroid(draft) {
  const all = draft.pieces.flatMap(shifted);
  const n = all.length;
  return {
    x: (all.reduce((s, [x]) => s + x + 0.5, 0) / n) * CELL,
    y: (all.reduce((s, [, y]) => s + y + 0.5, 0) / n) * CELL,
  };
}

const r = (n) => Math.round(n * 100) / 100;

/**
 * Rects for one piece. Tiles: one rounded square per cell. Fused: the same
 * squares plus bridges over the gaps between a piece's own cells (and a patch
 * where four meet), so the piece reads as one silhouette with rounded outer
 * corners and sharp inner ones.
 */
function pieceRects(p, { gap, radius, fused }, indent) {
  const cells = shifted(p);
  const has = (x, y) => cells.some(([u, v]) => u === x && v === y);
  const s = CELL - gap;
  const rect = (x, y, w, h, rx) =>
    `${indent}  <rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${rx ? ` rx="${rx}"` : ''}/>`;
  const out = cells.map(([x, y]) =>
    rect(x * CELL + gap / 2, y * CELL + gap / 2, s, s, radius),
  );
  if (fused) {
    for (const [x, y] of cells) {
      const x0 = x * CELL + gap / 2;
      const y0 = y * CELL + gap / 2;
      if (has(x + 1, y))
        out.push(rect(x0 + s - radius, y0, gap + 2 * radius, s));
      if (has(x, y + 1))
        out.push(rect(x0, y0 + s - radius, s, gap + 2 * radius));
      if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1))
        out.push(
          rect(
            x0 + s - radius,
            y0 + s - radius,
            gap + 2 * radius,
            gap + 2 * radius,
          ),
        );
    }
  }
  return out.join('\n');
}

/** fill: null = each piece's own colour, or one colour for all. */
function pieceGroups(draft, fill = null, indent = '  ') {
  const style = {
    gap: draft.gap ?? GAP,
    radius: draft.radius ?? RADIUS,
    fused: !!draft.fused,
  };
  return draft.pieces
    .map((p) => {
      const rects = pieceRects(p, style, indent);
      const c = typeof fill === 'function' ? fill(p.color) : (fill ?? p.color);
      return `${indent}<g id="${p.id}" fill="${c}">\n${rects}\n${indent}</g>`;
    })
    .join('\n');
}

const svg = (w, h, body, vb = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}">\n${body}\n</svg>\n`;

/** Emblem alone, transparent, viewBox tight to the artwork. */
function emblemSvg(draft, fill = null) {
  const b = bounds(draft);
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  return svg(w, h, pieceGroups(draft, fill), `${b.x0} ${b.y0} ${w} ${h}`);
}

/** 1024 app icon: navy square, emblem optically centred, no text. */
function iconSvg(draft, { size = 1024, fill = 0.66, bg = NAVY } = {}) {
  const b = bounds(draft);
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const scale = (size * fill) / Math.max(w, h);
  // Centre halfway between the bounding-box centre and the mass centroid.
  const c = centroid(draft);
  const cx = ((b.x0 + b.x1) / 2 + c.x) / 2;
  const cy = ((b.y0 + b.y1) / 2 + c.y) / 2;
  const tx = size / 2 - cx * scale;
  const ty = size / 2 - cy * scale;
  const bgRect = bg
    ? `  <rect id="background" width="${size}" height="${size}" fill="${bg}"/>\n`
    : '';
  return svg(
    size,
    size,
    `${bgRect}  <g id="emblem" transform="translate(${r(tx)} ${r(ty)}) scale(${r(scale * 1000) / 1000})">\n${pieceGroups(draft, null, '    ')}\n  </g>`,
  );
}

/** On light backgrounds a warm-white piece would vanish: draw it navy. */
const onLight = (c) => (c === WORDMARK ? NAVY : c);

/** Stacked logo: emblem over live-text wordmark (Montserrat ExtraBold). */
function stackedSvg(draft, { bg = NAVY, text = WORDMARK } = {}) {
  const fill = bg === WORDMARK ? onLight : null;
  const W = 1200;
  const H = 1200;
  const b = bounds(draft);
  const h = b.y1 - b.y0;
  const emblemH = 560;
  const scale = emblemH / h;
  const top = 200;
  const tx = W / 2 - ((b.x0 + b.x1) / 2) * scale;
  const ty = top - b.y0 * scale;
  const bgRect = bg
    ? `  <rect id="background" width="${W}" height="${H}" fill="${bg}"/>\n`
    : '';
  return svg(
    W,
    H,
    `${bgRect}  <g id="emblem" transform="translate(${r(tx)} ${r(ty)}) scale(${r(scale * 1000) / 1000})">\n${pieceGroups(draft, fill, '    ')}\n  </g>\n` +
      `  <text id="wordmark" x="${W / 2}" y="${top + emblemH + 230}" text-anchor="middle" fill="${text}" font-family="Montserrat, 'Montserrat ExtraBold', sans-serif" font-weight="800" font-size="168" letter-spacing="10">BLOKTRIS</text>`,
  );
}

// ---- Write ----------------------------------------------------------------
mkdirSync(OUT, { recursive: true });
const drafts = [...B2_DRAFTS, ...B_DRAFTS, ...V1_DRAFTS].map(fromGrid);
let count = 0;
const write = (name, content) => {
  writeFileSync(join(OUT, name), content);
  count++;
};

for (const d of drafts) {
  validate(d);
  write(`${d.id}-emblem.svg`, emblemSvg(d));
  write(`${d.id}-emblem-on-light.svg`, emblemSvg(d, onLight));
  write(`${d.id}-emblem-black.svg`, emblemSvg(d, NAVY));
  write(`${d.id}-emblem-white.svg`, emblemSvg(d, '#FFFFFF'));
  write(`${d.id}-icon.svg`, iconSvg(d));
  write(`${d.id}-stacked.svg`, stackedSvg(d));
  write(
    `${d.id}-stacked-light.svg`,
    stackedSvg(d, { bg: WORDMARK, text: NAVY }),
  );
}

// ---- Preview sheet --------------------------------------------------------
const sizes = [192, 96, 48, 32, 16];
const inline = (s) => s.replace(/ width="\d+" height="\d+"/, '');
const pieceList = (d) =>
  d.pieces
    .map(
      (p) =>
        `<span class="chip" style="--c:${p.color}"></span>${p.shape} (${p.cells.length})`,
    )
    .join(' &nbsp; ');
const section = (d) => `
<section>
  <h2>${d.name}</h2>
  <p class="note">${d.note}</p>
  <p class="pieces">${pieceList(d)}</p>
  <div class="row">
    <figure><div class="frame navy">${inline(stackedSvg(d))}</div><figcaption>Stacked logo, dark</figcaption></figure>
    <figure><div class="frame light">${inline(stackedSvg(d, { bg: WORDMARK, text: NAVY }))}</div><figcaption>Stacked logo, light</figcaption></figure>
    <figure><div class="frame">${inline(iconSvg(d))}</div><figcaption>App icon 1024 (no text)</figcaption></figure>
  </div>
  <div class="row small">
    ${sizes
      .map(
        (s) =>
          `<figure><img src="drafts/${d.id}-icon.svg" width="${s}" height="${s}" alt=""><figcaption>${s}px</figcaption></figure>`,
      )
      .join('')}
    ${sizes
      .slice(1, 4)
      .map(
        (s) =>
          `<figure><img class="masked" src="drafts/${d.id}-icon.svg" width="${s}" height="${s}" alt=""><figcaption>${s}px masked</figcaption></figure>`,
      )
      .join('')}
  </div>
  <div class="row mono">
    <figure><div class="frame plain white"><img src="drafts/${d.id}-emblem-black.svg" alt=""></div><figcaption>One colour, black</figcaption></figure>
    <figure><div class="frame plain navy"><img src="drafts/${d.id}-emblem-white.svg" alt=""></div><figcaption>One colour, white</figcaption></figure>
    <figure><div class="frame plain white"><img src="drafts/${d.id}-emblem-on-light.svg" alt=""></div><figcaption>Full colour on white</figcaption></figure>
    <figure><div class="frame plain white"><img src="drafts/${d.id}-emblem.svg" alt="" style="filter: grayscale(1)"></div><figcaption>Greyscale check</figcaption></figure>
  </div>
</section>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>BLOKTRIS emblem drafts</title>
<style>
  @font-face { font-family: Montserrat; font-weight: 800; src: url(fonts/Montserrat_800ExtraBold.ttf); }
  body { margin: 0; padding: 32px; background: #10151d; color: #e8e6e1; font: 15px/1.5 system-ui, sans-serif; }
  h1 { font: 800 28px Montserrat, sans-serif; letter-spacing: .04em; }
  h2 { font: 800 22px Montserrat, sans-serif; margin: 0 0 4px; }
  section { border-top: 1px solid #2a3340; padding: 28px 0; }
  .note { max-width: 70ch; color: #b9c0ca; margin: 0 0 8px; }
  .pieces { font-size: 13px; color: #8fa0b5; margin: 0 0 16px; }
  .chip { display: inline-block; width: 10px; height: 10px; border-radius: 2px; background: var(--c); margin-right: 4px; vertical-align: -1px; }
  .row { display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-end; margin-bottom: 20px; }
  figure { margin: 0; text-align: center; }
  figcaption { font-size: 12px; color: #8fa0b5; margin-top: 6px; }
  .frame { width: 260px; height: 260px; border-radius: 6px; overflow: hidden; }
  .frame svg { width: 100%; height: 100%; display: block; }
  .frame.plain { display: grid; place-items: center; }
  .frame.plain img { width: 55%; height: 55%; object-fit: contain; }
  .mono .frame { width: 160px; height: 160px; }
  .white { background: #fff; } .navy { background: ${NAVY}; } .light { background: ${WORDMARK}; }
  .small img { display: block; margin: 0 auto; }
  .masked { border-radius: 22%; }
</style>
</head>
<body>
<h1>BLOKTRIS — emblem drafts</h1>
<p class="note">Cell ${CELL}u, gap ${GAP}%, corner radius ${RADIUS}%. v2 drafts (the negative-space b) use the app's player colours: blue ${APP.blue}, yellow ${APP.yellow}, red ${APP.red}, green ${APP.green}, on navy ${NAVY}. v1 drafts keep the brief's palette. Wordmark is live Montserrat ExtraBold text (draft only).</p>
${drafts.map(section).join('\n')}
</body>
</html>
`;
writeFileSync(join(HERE, 'preview.html'), html);
console.log(`Wrote ${count} SVGs to ${OUT} and preview.html`);
for (const d of drafts)
  console.log(
    `${d.id}: ${d.pieces.map((p) => `${p.key}=${p.shape}`).join(' ')}`,
  );
