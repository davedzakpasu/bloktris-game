// Builds the final BLOKTRIS identity (direction b2d) into design/logo/final/.
// Run: node design/logo/final.mjs            SVGs only
//      node design/logo/final.mjs --png      SVGs + PNG exports (needs Chrome or Edge)
//
// The emblem: five Blokus pieces whose empty space draws a lowercase b.
// Every piece is one outline (rounded outer corners, sharp inner corners)
// built from its cells on a 100-unit grid. The wordmark is Montserrat
// ExtraBold, turned into outlines here so no file depends on the font.

import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { glyphPath, loadFont } from './ttf.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'final');
const FONT = join(HERE, 'fonts', 'Montserrat_800ExtraBold.ttf');

// ---- Tokens ---------------------------------------------------------------
export const COLORS = {
  navy: '#071426', // brand background
  blue: '#3b82f6', // app player colours (src/ui/theme.ts)
  yellow: '#f59e0b',
  red: '#ef4444',
  green: '#10b981',
  warmWhite: '#FFF9EF', // wordmark and counter
  black: '#000000',
  white: '#FFFFFF',
};
const CELL = 100;
const GAP = 5; // inset between neighbouring pieces: 2.5 units on every edge
const RADIUS = 16; // outer corner radius
const TRACKING = 0.04; // em
const KERN = { LO: -11, KT: -27, KO: -42 }; // Montserrat ExtraBold GPOS pairs, per 1000 em

// ---- Emblem definition ----------------------------------------------------
const GRID = ['A.CC..', 'A.CCC.', 'A....E', 'A.DD.E', 'A....E', '.BBBB.'];
const PIECES = {
  A: { id: 'stem-i5', role: 'blue' },
  C: { id: 'cap-p5', role: 'yellow' },
  E: { id: 'wall-i3', role: 'red' },
  B: { id: 'floor-i4', role: 'green' },
  D: { id: 'counter-domino', role: 'counter' },
};
// Colour schemes: role -> fill.
const SCHEMES = {
  dark: {
    blue: COLORS.blue,
    yellow: COLORS.yellow,
    red: COLORS.red,
    green: COLORS.green,
    counter: COLORS.warmWhite,
  },
  light: {
    blue: COLORS.blue,
    yellow: COLORS.yellow,
    red: COLORS.red,
    green: COLORS.green,
    counter: COLORS.navy,
  },
  black: Object.fromEntries(
    ['blue', 'yellow', 'red', 'green', 'counter'].map((k) => [k, COLORS.black]),
  ),
  white: Object.fromEntries(
    ['blue', 'yellow', 'red', 'green', 'counter'].map((k) => [k, COLORS.white]),
  ),
  navy: Object.fromEntries(
    ['blue', 'yellow', 'red', 'green', 'counter'].map((k) => [k, COLORS.navy]),
  ),
};

const cellsOf = (key) =>
  GRID.flatMap((row, y) =>
    [...row].flatMap((ch, x) => (ch === key ? [[x, y]] : [])),
  );

// ---- Checks (same rules as the drafts) ------------------------------------
const EXPECT = { A: 'I5', C: 'P5', E: 'I3', B: 'I4', D: 'domino' };
function check() {
  const norm = (cells) => {
    const mx = Math.min(...cells.map(([x]) => x));
    const my = Math.min(...cells.map(([, y]) => y));
    return cells
      .map(([x, y]) => `${x - mx},${y - my}`)
      .sort()
      .join(' ');
  };
  const orients = (cells) => {
    const out = new Set();
    let s = cells;
    for (let f = 0; f < 2; f++) {
      for (let r = 0; r < 4; r++) {
        out.add(norm(s));
        s = s.map(([x, y]) => [y, -x]);
      }
      s = s.map(([x, y]) => [-x, y]);
    }
    return out;
  };
  const REF = {
    I5: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ],
    P5: [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [0, 2],
    ],
    I3: [
      [0, 0],
      [1, 0],
      [2, 0],
    ],
    I4: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
    domino: [
      [0, 0],
      [1, 0],
    ],
  };
  const keys = Object.keys(PIECES);
  for (const k of keys)
    if (!orients(REF[EXPECT[k]]).has(norm(cellsOf(k))))
      throw new Error(`piece ${k} is not ${EXPECT[k]}`);
  for (let i = 0; i < keys.length; i++)
    for (let j = i + 1; j < keys.length; j++)
      for (const [x, y] of cellsOf(keys[i]))
        for (const [u, v] of cellsOf(keys[j]))
          if (Math.abs(x - u) + Math.abs(y - v) === 1)
            throw new Error(`${keys[i]} and ${keys[j]} share a side`);
}

// ---- One outline per piece --------------------------------------------------
const f2 = (n) => Math.round(n * 100) / 100;

/** Rounded outline of a hole-free polyomino, inset by GAP / 2. */
function pieceOutline(cells) {
  const has = (x, y) => cells.some(([u, v]) => u === x && v === y);
  // Boundary edges, clockwise on screen (y down): interior on the right.
  const edges = [];
  for (const [x, y] of cells) {
    if (!has(x, y - 1))
      edges.push([
        [x, y],
        [x + 1, y],
      ]);
    if (!has(x + 1, y))
      edges.push([
        [x + 1, y],
        [x + 1, y + 1],
      ]);
    if (!has(x, y + 1))
      edges.push([
        [x + 1, y + 1],
        [x, y + 1],
      ]);
    if (!has(x - 1, y))
      edges.push([
        [x, y + 1],
        [x, y],
      ]);
  }
  const key = ([x, y]) => `${x},${y}`;
  const from = new Map();
  for (const e of edges) {
    if (from.has(key(e[0]))) throw new Error('pinch point in piece outline');
    from.set(key(e[0]), e);
  }
  // Walk the loop, keeping only the corners.
  const loop = [];
  let e = edges[0];
  do {
    loop.push(e[0]);
    e = from.get(key(e[1]));
  } while (e !== edges[0]);
  const corners = loop.filter((p, i) => {
    const a = loop[(i - 1 + loop.length) % loop.length];
    const b = loop[(i + 1) % loop.length];
    return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
  });
  const n = corners.length;
  const unit = (a, b) => {
    const dx = Math.sign(b[0] - a[0]);
    const dy = Math.sign(b[1] - a[1]);
    return [dx, dy];
  };
  const inset = GAP / 2;
  const pts = corners.map((p, i) => {
    const a = corners[(i - 1 + n) % n];
    const b = corners[(i + 1) % n];
    const d1 = unit(a, p);
    const d2 = unit(p, b);
    const n1 = [-d1[1], d1[0]]; // inward normal (interior on the right)
    const n2 = [-d2[1], d2[0]];
    const convex = d1[0] * d2[1] - d1[1] * d2[0] > 0;
    return {
      x: p[0] * CELL + inset * (n1[0] + n2[0]),
      y: p[1] * CELL + inset * (n1[1] + n2[1]),
      d1,
      d2,
      convex,
    };
  });
  const R = RADIUS;
  const segs = pts.map((p) =>
    p.convex
      ? {
          in: [p.x - R * p.d1[0], p.y - R * p.d1[1]],
          out: [p.x + R * p.d2[0], p.y + R * p.d2[1]],
          arc: true,
        }
      : { in: [p.x, p.y], out: [p.x, p.y], arc: false },
  );
  let d = `M${f2(segs[0].out[0])} ${f2(segs[0].out[1])}`;
  for (let i = 1; i <= n; i++) {
    const s = segs[i % n];
    d += `L${f2(s.in[0])} ${f2(s.in[1])}`;
    if (s.arc) d += `A${R} ${R} 0 0 1 ${f2(s.out[0])} ${f2(s.out[1])}`;
  }
  return d + 'Z';
}

const EMBLEM_W = Math.max(...GRID.map((r) => r.length)) * CELL;
const EMBLEM_H = GRID.length * CELL;

function emblemGroups(scheme, indent = '  ') {
  return Object.entries(PIECES)
    .map(
      ([k, p]) =>
        `${indent}<g id="${p.id}" fill="${scheme[p.role]}">\n${indent}  <path d="${pieceOutline(cellsOf(k))}"/>\n${indent}</g>`,
    )
    .join('\n');
}

// ---- Wordmark -------------------------------------------------------------
const font = loadFont(FONT);
const WORD = 'BLOKTRIS';
// The Pi app's name, for now with the same emblem (its b fits both).
const PI_WORD = 'BISKORNA';

/** Outlined wordmark at a font size, origin at the left of the baseline. */
function wordmarkPaths(size, word = WORD) {
  const scale = size / font.unitsPerEm;
  const track = TRACKING * font.unitsPerEm;
  let x = 0;
  const parts = [];
  [...word].forEach((ch, i) => {
    const g = font.glyphIndex(ch.codePointAt(0));
    parts.push(glyphPath(font, g, x * scale, 0, scale));
    x += font.advance(g);
    const next = word[i + 1];
    if (next) x += track + ((KERN[ch + next] ?? 0) * font.unitsPerEm) / 1000;
  });
  // Visible width: drop the last letter's right side bearing approximately
  // by measuring the outline's extent.
  const d = parts.join('');
  const xs = [
    ...d.matchAll(/[MLQ]([-\d.]+) ([-\d.]+)(?: ([-\d.]+) ([-\d.]+))?/g),
  ].flatMap((m) => (m[3] ? [+m[1], +m[3]] : [+m[1]]));
  const ys = [
    ...d.matchAll(/[MLQ][-\d.]+ ([-\d.]+)(?: [-\d.]+ ([-\d.]+))?/g),
  ].flatMap((m) => (m[2] ? [+m[1], +m[2]] : [+m[1]]));
  return {
    d,
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
}

/** Font size that makes the outlined word `width` wide. */
function sizeForWidth(width, word = WORD) {
  const w = wordmarkPaths(1000, word);
  return (1000 * width) / (w.x1 - w.x0);
}

function wordmarkGroup({
  width,
  cx,
  top,
  fill,
  outlined,
  indent = '  ',
  word = WORD,
}) {
  const size = sizeForWidth(width, word);
  const w = wordmarkPaths(size, word);
  const tx = cx - (w.x0 + w.x1) / 2;
  const ty = top - w.y0; // place the cap tops at `top`
  if (outlined)
    return `${indent}<g id="wordmark" fill="${fill}" transform="translate(${f2(tx)} ${f2(ty)})">\n${indent}  <path d="${w.d}"/>\n${indent}</g>`;
  // Live text: same size, tracking and position (kerning comes from the font).
  return `${indent}<text id="wordmark" x="${f2(cx)}" y="${f2(ty)}" text-anchor="middle" fill="${fill}" font-family="Montserrat" font-weight="800" font-size="${f2(size)}" letter-spacing="${f2(TRACKING * size)}">${word}</text>`;
}

// ---- Compositions -----------------------------------------------------------
const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f2(w)} ${f2(h)}" width="${f2(w)}" height="${f2(h)}">\n  <title>${title}</title>\n${body}\n</svg>\n`;
const bgRect = (w, h, fill) =>
  fill
    ? `  <rect id="background" width="${f2(w)}" height="${f2(h)}" fill="${fill}"/>\n`
    : '';

// Stacked lockup proportions (emblem units): wordmark 1.3 × emblem width,
// 0.55 cell between them, clear space of one cell all round.
const LOCKUP = { wordWidth: 1.3 * EMBLEM_W, space: 55, margin: 100 };

// Another word keeps the canvas of BLOKTRIS, so the app can swap the images.
function stacked({ scheme, text, bg, outlined, word = WORD }) {
  const W = LOCKUP.wordWidth + 2 * LOCKUP.margin;
  const wm = wordmarkPaths(sizeForWidth(LOCKUP.wordWidth));
  const capH = wm.y1 - wm.y0;
  const H = LOCKUP.margin * 2 + EMBLEM_H + LOCKUP.space + capH;
  const ex = (W - EMBLEM_W) / 2;
  const body =
    bgRect(W, H, bg) +
    `  <g id="emblem" transform="translate(${f2(ex)} ${LOCKUP.margin})">\n${emblemGroups(scheme, '    ')}\n  </g>\n` +
    wordmarkGroup({
      width: LOCKUP.wordWidth,
      cx: W / 2,
      top: LOCKUP.margin + EMBLEM_H + LOCKUP.space,
      fill: text,
      outlined,
      word,
    });
  return svg(W, H, body, word);
}

function emblemOnly(scheme, pad = 0) {
  const W = EMBLEM_W + 2 * pad;
  const H = EMBLEM_H + 2 * pad;
  return svg(
    W,
    H,
    `  <g id="emblem" transform="translate(${pad} ${pad})">\n${emblemGroups(scheme, '    ')}\n  </g>`,
    'BLOKTRIS emblem',
  );
}

function wordmarkOnly({ fill, outlined }) {
  const wm = wordmarkPaths(sizeForWidth(LOCKUP.wordWidth));
  const pad = 40;
  const W = LOCKUP.wordWidth + 2 * pad;
  const H = wm.y1 - wm.y0 + 2 * pad;
  return svg(
    W,
    H,
    wordmarkGroup({
      width: LOCKUP.wordWidth,
      cx: W / 2,
      top: pad,
      fill,
      outlined,
    }),
    'BLOKTRIS',
  );
}

/**
 * Link-preview card (Open Graph, 1200 × 630): the stacked lockup, clear space
 * included, centred on navy at the card's full height.
 */
function socialCard({ w = 1200, h = 630, word = WORD } = {}) {
  const lockup = stacked({
    scheme: SCHEMES.dark,
    text: COLORS.warmWhite,
    outlined: true,
    word,
  });
  const [, lw, lh] = lockup
    .match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
    .map(Number);
  const scale = h / lh;
  const inner = lockup
    .replace(/^<svg[^>]*>\n\s*<title>[^<]*<\/title>\n/, '')
    .replace(/<\/svg>\n$/, '');
  return svg(
    w,
    h,
    bgRect(w, h, COLORS.navy) +
      `  <g id="lockup" transform="translate(${f2((w - lw * scale) / 2)} 0) scale(${f2(scale * 10000) / 10000})">\n${inner}  </g>`,
    word,
  );
}

/** Square canvas with the emblem optically centred at `fill` of the side. */
function square({ size = 1024, fill, bg, scheme }) {
  const scale = (size * fill) / Math.max(EMBLEM_W, EMBLEM_H);
  // Optical centre: halfway between the box centre and the mass centre.
  const cells = Object.keys(PIECES).flatMap(cellsOf);
  const mx = (cells.reduce((s, [x]) => s + x + 0.5, 0) / cells.length) * CELL;
  const my = (cells.reduce((s, [, y]) => s + y + 0.5, 0) / cells.length) * CELL;
  const cx = (EMBLEM_W / 2 + mx) / 2;
  const cy = (EMBLEM_H / 2 + my) / 2;
  const tx = size / 2 - cx * scale;
  const ty = size / 2 - cy * scale;
  return svg(
    size,
    size,
    bgRect(size, size, bg) +
      `  <g id="emblem" transform="translate(${f2(tx)} ${f2(ty)}) scale(${f2(scale * 10000) / 10000})">\n${emblemGroups(scheme, '    ')}\n  </g>`,
    'BLOKTRIS',
  );
}

// ---- Write ----------------------------------------------------------------
check();
// Clear generated folders only (BRAND.md lives next to them); keep the PNGs
// unless this run re-exports them.
const WITH_PNG = process.argv.includes('--png');
for (const dir of WITH_PNG ? ['svg', 'png'] : ['svg'])
  rmSync(join(OUT, dir), { recursive: true, force: true });
for (const dir of ['svg', 'svg/source', 'png', 'png/app', 'png/app/pi'])
  mkdirSync(join(OUT, dir), { recursive: true });

const files = {
  // Delivery SVGs: wordmark outlined, no font needed.
  'svg/bloktris-stacked-dark.svg': stacked({
    scheme: SCHEMES.dark,
    text: COLORS.warmWhite,
    bg: COLORS.navy,
    outlined: true,
  }),
  'svg/bloktris-stacked-light.svg': stacked({
    scheme: SCHEMES.light,
    text: COLORS.navy,
    bg: COLORS.warmWhite,
    outlined: true,
  }),
  'svg/bloktris-stacked-dark-transparent.svg': stacked({
    scheme: SCHEMES.dark,
    text: COLORS.warmWhite,
    outlined: true,
  }),
  'svg/bloktris-stacked-light-transparent.svg': stacked({
    scheme: SCHEMES.light,
    text: COLORS.navy,
    outlined: true,
  }),
  'svg/bloktris-stacked-black.svg': stacked({
    scheme: SCHEMES.black,
    text: COLORS.black,
    outlined: true,
  }),
  'svg/bloktris-stacked-white.svg': stacked({
    scheme: SCHEMES.white,
    text: COLORS.white,
    outlined: true,
  }),
  'svg/bloktris-emblem-dark.svg': emblemOnly(SCHEMES.dark),
  'svg/bloktris-emblem-light.svg': emblemOnly(SCHEMES.light),
  'svg/bloktris-emblem-black.svg': emblemOnly(SCHEMES.black),
  'svg/bloktris-emblem-white.svg': emblemOnly(SCHEMES.white),
  'svg/bloktris-wordmark-warm-white.svg': wordmarkOnly({
    fill: COLORS.warmWhite,
    outlined: true,
  }),
  'svg/bloktris-wordmark-navy.svg': wordmarkOnly({
    fill: COLORS.navy,
    outlined: true,
  }),
  'svg/bloktris-wordmark-black.svg': wordmarkOnly({
    fill: COLORS.black,
    outlined: true,
  }),
  'svg/bloktris-wordmark-white.svg': wordmarkOnly({
    fill: COLORS.white,
    outlined: true,
  }),
  'svg/bloktris-icon.svg': square({
    fill: 0.62,
    bg: COLORS.navy,
    scheme: SCHEMES.dark,
  }),
  // Android adaptive icon: emblem inside the 66/108 safe circle.
  'svg/android-adaptive-foreground.svg': square({
    fill: 0.42,
    scheme: SCHEMES.dark,
  }),
  'svg/android-adaptive-background.svg': svg(
    1024,
    1024,
    bgRect(1024, 1024, COLORS.navy).trimEnd(),
    'BLOKTRIS background',
  ),
  'svg/android-monochrome.svg': square({ fill: 0.42, scheme: SCHEMES.white }),
  'svg/bloktris-social-card.svg': socialCard(),
  // The Pi app.
  'svg/biskorna-stacked-dark-transparent.svg': stacked({
    scheme: SCHEMES.dark,
    text: COLORS.warmWhite,
    outlined: true,
    word: PI_WORD,
  }),
  'svg/biskorna-social-card.svg': socialCard({ word: PI_WORD }),
  // Editable sources: live text (needs Montserrat ExtraBold installed).
  'svg/source/bloktris-stacked-dark-live-text.svg': stacked({
    scheme: SCHEMES.dark,
    text: COLORS.warmWhite,
    bg: COLORS.navy,
    outlined: false,
  }),
  'svg/source/bloktris-stacked-light-live-text.svg': stacked({
    scheme: SCHEMES.light,
    text: COLORS.navy,
    bg: COLORS.warmWhite,
    outlined: false,
  }),
  'svg/source/bloktris-wordmark-live-text.svg': wordmarkOnly({
    fill: COLORS.warmWhite,
    outlined: false,
  }),
};
for (const [name, content] of Object.entries(files))
  writeFileSync(join(OUT, name), content);
console.log(`Wrote ${Object.keys(files).length} SVGs to ${OUT}`);

// ---- Preview page for the final set -----------------------------------------
// Uses only files in this folder (svg/ and the committed png/ exports), so it
// opens straight from disk.
function previewHtml() {
  const grid = [];
  for (let i = 0; i <= 6; i++) {
    grid.push(
      `<line x1="${i * CELL}" y1="0" x2="${i * CELL}" y2="${EMBLEM_H}"/>`,
    );
    grid.push(
      `<line x1="0" y1="${i * CELL}" x2="${EMBLEM_W}" y2="${i * CELL}"/>`,
    );
  }
  const labels = Object.entries(PIECES)
    .map(([k, p]) => {
      const cells = cellsOf(k);
      const x = cells.reduce((t, [cx]) => t + cx, 0) / cells.length;
      const y = cells.reduce((t, [, cy]) => t + cy, 0) / cells.length;
      const dark = p.role === 'counter' || p.role === 'yellow';
      return `<text x="${x * CELL + 50}" y="${y * CELL + 62}" fill="${dark ? COLORS.navy : COLORS.white}">${k}</text>`;
    })
    .join('');
  const construction = `<svg viewBox="-20 -20 640 640" class="construction">
  <g fill="none" stroke="#2a3a55" stroke-width="2" stroke-dasharray="6 6">${grid.join('')}</g>
  ${emblemGroups(SCHEMES.dark)}
  <g font-family="Montserrat, sans-serif" font-weight="800" font-size="34" text-anchor="middle">${labels}</g>
</svg>`;
  const pieceRows = Object.entries(PIECES)
    .map(([k, p]) => {
      const c = SCHEMES.dark[p.role];
      return `<tr><td><span class="chip" style="background:${c}"></span></td><td>${k}</td><td>${p.id.split('-')[0]}</td><td>${EXPECT[k]}</td><td>${cellsOf(k).length}</td><td><code>${c}</code></td></tr>`;
    })
    .join('');
  const swatches = [
    ['Navy', COLORS.navy, 'Background'],
    ['Blue', COLORS.blue, 'Stem · player 1'],
    ['Yellow', COLORS.yellow, 'Cap · player 2'],
    ['Red', COLORS.red, 'Wall · player 3'],
    ['Green', COLORS.green, 'Floor · player 4'],
    ['Warm white', COLORS.warmWhite, 'Wordmark · counter'],
  ]
    .map(
      ([n, c, use]) =>
        `<figure class="swatch"><div style="background:${c}"></div><figcaption><b>${n}</b><br><code>${c}</code><br>${use}</figcaption></figure>`,
    )
    .join('');
  const sizes = [192, 96, 48, 32, 16]
    .map(
      (s) =>
        `<figure><img src="png/bloktris-icon-${s}.png" width="${s}" height="${s}" alt=""><figcaption>${s} px</figcaption></figure>`,
    )
    .join('');
  // Android launchers show the middle 72/108 of the adaptive layers, masked.
  const adaptive = (shape, label) =>
    `<figure><div class="adaptive ${shape}"><img src="png/app/adaptive-logo.png" alt=""></div><figcaption>${label}</figcaption></figure>`;
  const fig = (src, cls, cap) =>
    `<figure><div class="frame ${cls}"><img src="${src}" alt=""></div><figcaption>${cap}</figcaption></figure>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>BLOKTRIS — final identity</title>
<style>
  body { margin: 0; padding: 40px; background: #10151d; color: #e8e6e1; font: 15px/1.55 system-ui, sans-serif; }
  h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: .02em; }
  h2 { margin: 0 0 12px; font-size: 18px; }
  p { max-width: 72ch; color: #b9c0ca; }
  section { border-top: 1px solid #2a3340; padding: 28px 0; }
  .row { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-end; }
  figure { margin: 0; text-align: center; }
  figcaption { font-size: 12px; color: #8fa0b5; margin-top: 8px; }
  .frame { width: 300px; height: 300px; border-radius: 8px; display: grid; place-items: center; overflow: hidden; }
  .frame img { max-width: 78%; max-height: 78%; }
  .frame.full img { max-width: 100%; max-height: 100%; }
  .navy { background: ${COLORS.navy}; } .light { background: ${COLORS.warmWhite}; } .white { background: #fff; }
  .app { background: #0E0F14; } .check { background: repeating-conic-gradient(#d9dde3 0 25%, #fff 0 50%) 0 0 / 20px 20px; }
  .hero { width: 420px; height: 420px; }
  .construction { width: 380px; height: 380px; background: ${COLORS.navy}; border-radius: 8px; }
  table { border-collapse: collapse; font-size: 14px; }
  td, th { padding: 6px 14px 6px 0; text-align: left; }
  th { color: #8fa0b5; font-weight: 600; }
  .chip { display: inline-block; width: 16px; height: 16px; border-radius: 4px; vertical-align: -3px; }
  .swatch div { width: 120px; height: 80px; border-radius: 8px; box-shadow: inset 0 0 0 1px #ffffff22; }
  .swatch figcaption { text-align: left; color: #b9c0ca; }
  .adaptive { width: 120px; height: 120px; overflow: hidden; background: ${COLORS.navy}; position: relative; }
  .adaptive img { position: absolute; width: 150%; height: 150%; left: -25%; top: -25%; }
  .circle { border-radius: 50%; } .squircle { border-radius: 30%; } .square { border-radius: 12%; }
  .themed { width: 120px; height: 120px; border-radius: 50%; background: #d7e3ff; position: relative; overflow: hidden; }
  .themed img { position: absolute; width: 150%; height: 150%; left: -25%; top: -25%; filter: brightness(0); opacity: .78; }
  .grid { display: grid; grid-template-columns: repeat(4, 64px); gap: 18px; padding: 20px; border-radius: 16px; background: linear-gradient(160deg, #263a5e, #0f1a2e); }
  .grid span { width: 64px; height: 64px; border-radius: 22%; background: #ffffff1f; }
  .grid img { width: 64px; height: 64px; border-radius: 22%; }
  code { color: #e8e6e1; }
</style>
</head>
<body>
<h1>BLOKTRIS — final identity</h1>
<p>Direction <b>b2d</b>: five Blokus pieces whose empty space draws a lowercase <b>b</b>. The pieces touch only corner to corner, and they use the app's four player colours. A warm-white domino fills the counter. Generated by <code>design/logo/final.mjs</code>. The spec is in <code>BRAND.md</code>.</p>

<section>
  <h2>Primary lockup</h2>
  <div class="row">
    ${fig('svg/bloktris-stacked-dark.svg', 'navy hero full', 'Stacked, on navy (primary)')}
    ${fig('svg/bloktris-stacked-light.svg', 'light hero full', 'Stacked, on warm white')}
  </div>
</section>

<section>
  <h2>Construction</h2>
  <div class="row">
    <figure>${construction}<figcaption>6 × 6 grid of 100-unit cells. Radius 16, inset 2.5. Pieces meet only at corners.</figcaption></figure>
    <table>
      <tr><th></th><th>Key</th><th>Role</th><th>Piece</th><th>Cells</th><th>Colour</th></tr>
      ${pieceRows}
    </table>
  </div>
</section>

<section>
  <h2>Colour</h2>
  <div class="row">${swatches}</div>
</section>

<section>
  <h2>App icon</h2>
  <div class="row">
    ${fig('svg/bloktris-icon.svg', 'full', '1024 master (no text, no baked corners)')}
    <figure><div class="grid"><span></span><span></span><img src="png/bloktris-icon-192.png" alt=""><span></span><span></span><span></span><span></span><span></span></div><figcaption>Among other apps</figcaption></figure>
  </div>
  <h2 style="margin-top:24px">Size checks (actual exported PNGs)</h2>
  <div class="row">${sizes}</div>
</section>

<section>
  <h2>Android adaptive icon</h2>
  <div class="row">
    ${adaptive('circle', 'Circle mask')}
    ${adaptive('squircle', 'Squircle mask')}
    ${adaptive('square', 'Rounded-square mask')}
    <figure><div class="themed"><img src="png/app/adaptive-monochrome.png" alt=""></div><figcaption>Themed (monochrome layer)</figcaption></figure>
    ${fig('png/app/adaptive-logo.png', 'check full', 'Foreground layer (transparent)')}
  </div>
</section>

<section>
  <h2>Variants</h2>
  <div class="row">
    ${fig('svg/bloktris-emblem-dark.svg', 'navy', 'Emblem, dark')}
    ${fig('svg/bloktris-emblem-light.svg', 'light', 'Emblem, light')}
    ${fig('svg/bloktris-emblem-black.svg', 'white', 'One colour, black')}
    ${fig('svg/bloktris-emblem-white.svg', 'navy', 'One colour, white')}
    ${fig('svg/bloktris-stacked-black.svg', 'white full', 'Lockup, black')}
    ${fig('svg/bloktris-stacked-white.svg', 'navy full', 'Lockup, white')}
    ${fig('svg/bloktris-wordmark-warm-white.svg', 'navy', 'Wordmark, warm white')}
    ${fig('svg/bloktris-wordmark-navy.svg', 'light', 'Wordmark, navy')}
  </div>
</section>

<section>
  <h2>In the app</h2>
  <div class="row">
    ${fig('png/app/logo-stacked.png', 'app', 'Home screen (assets/logo-stacked.png)')}
    ${fig('png/app/splash.png', 'app', 'Splash on #0E0F14 (assets/splash.png)')}
  </div>
</section>
</body>
</html>
`;
}
writeFileSync(join(OUT, 'preview.html'), previewHtml());

// ---- PNG export (headless Chrome / Edge) ------------------------------------
if (process.argv.includes('--png')) {
  const browser = [
    process.env.CHROME ?? '',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].find(existsSync);
  if (!browser) throw new Error('PNG export needs Chrome or Edge');
  const profile = join(OUT, '.chrome-profile');

  /** Render an SVG at w × h through a tiny HTML page (transparent background). */
  function png(svgName, outName, w, h = w) {
    const page = join(OUT, '.render.html');
    writeFileSync(
      page,
      `<!DOCTYPE html><html><head><style>html,body{margin:0;background:transparent}img{display:block;width:${w}px;height:${h}px}</style></head><body><img src="${pathToFileURL(join(OUT, svgName)).href}"></body></html>`,
    );
    execFileSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        `--user-data-dir=${profile}`,
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--default-background-color=00000000',
        `--window-size=${w},${h}`,
        `--screenshot=${join(OUT, outName)}`,
        pathToFileURL(page).href,
      ],
      { stdio: 'ignore', timeout: 60000 },
    );
    if (!existsSync(join(OUT, outName)))
      throw new Error(`no PNG for ${outName}`);
  }

  const aspect = (name) => {
    const m = files[name].match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    return +m[2] / +m[1];
  };
  // App icon master and size checks.
  png('svg/bloktris-icon.svg', 'png/bloktris-icon-1024.png', 1024);
  for (const s of [512, 192, 96, 48, 32, 16])
    png('svg/bloktris-icon.svg', `png/bloktris-icon-${s}.png`, s);
  // Lockups, emblem and wordmark.
  for (const name of [
    'bloktris-stacked-dark',
    'bloktris-stacked-light',
    'bloktris-stacked-dark-transparent',
    'bloktris-stacked-light-transparent',
    'bloktris-stacked-black',
    'bloktris-stacked-white',
  ])
    png(
      `svg/${name}.svg`,
      `png/${name}-1200.png`,
      1200,
      Math.round(1200 * aspect(`svg/${name}.svg`)),
    );
  for (const name of ['dark', 'light', 'black', 'white'])
    png(
      `svg/bloktris-emblem-${name}.svg`,
      `png/bloktris-emblem-${name}-1024.png`,
      1024,
    );
  for (const name of ['warm-white', 'navy', 'black', 'white'])
    png(
      `svg/bloktris-wordmark-${name}.svg`,
      `png/bloktris-wordmark-${name}-1600.png`,
      1600,
      Math.round(1600 * aspect(`svg/bloktris-wordmark-${name}.svg`)),
    );
  // Ready-to-drop app assets (same names as assets/ in the app).
  png('svg/bloktris-icon.svg', 'png/app/logo.png', 1024);
  png('svg/android-adaptive-foreground.svg', 'png/app/adaptive-logo.png', 1024);
  png('svg/android-monochrome.svg', 'png/app/adaptive-monochrome.png', 1024);
  png('svg/bloktris-icon.svg', 'png/app/favicon.png', 48);
  // Web page extras (public/): link-preview card and iOS home-screen icon.
  png('svg/bloktris-social-card.svg', 'png/app/og-image.png', 1200, 630);
  png('svg/bloktris-icon.svg', 'png/app/apple-touch-icon.png', 180);
  png('svg/bloktris-emblem-dark.svg', 'png/app/splash.png', 1024);
  // Home-screen lockup (src/ui/AppLogo.tsx): stacked, transparent, for the dark app.
  png(
    'svg/bloktris-stacked-dark-transparent.svg',
    'png/app/logo-stacked.png',
    1200,
    Math.round(1200 * aspect('svg/bloktris-stacked-dark-transparent.svg')),
  );
  // The Pi app's (assets/pi/).
  png(
    'svg/biskorna-stacked-dark-transparent.svg',
    'png/app/pi/logo-stacked.png',
    1200,
    Math.round(1200 * aspect('svg/biskorna-stacked-dark-transparent.svg')),
  );
  png('svg/biskorna-social-card.svg', 'png/app/pi/og-image.png', 1200, 630);

  rmSync(profile, { recursive: true, force: true });
  rmSync(join(OUT, '.render.html'), { force: true });
  const count =
    readdirSync(join(OUT, 'png')).length +
    readdirSync(join(OUT, 'png/app')).length +
    readdirSync(join(OUT, 'png/app/pi')).length -
    2;
  console.log(`Wrote ${count} PNGs to ${join(OUT, 'png')}`);
}
