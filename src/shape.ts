// src/shape.ts
import type { Coord, Orientation, PieceDef, Shape } from './types';

// Build a matrix from coords, normalized to top-left at 0,0
export function coordsToShape(cells: Coord[]): Shape {
  const maxX = Math.max(...cells.map((c) => c.x));
  const maxY = Math.max(...cells.map((c) => c.y));
  const m: Shape = Array.from({ length: maxY + 1 }, () =>
    Array(maxX + 1).fill(0),
  );
  cells.forEach(({ x, y }) => (m[y][x] = 1));
  return m;
}

export const rotate90 = (m: Shape): Shape => {
  const h = m.length,
    w = m[0].length;
  const out = Array.from({ length: w }, () => Array(h).fill(0));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) out[x][h - 1 - y] = m[y][x];
  return out;
};

export const flipH = (m: Shape): Shape => m.map((row) => [...row].reverse());

export const normalize = (m: Shape): Shape => {
  let top = 0,
    bottom = m.length - 1,
    left = 0,
    right = m[0].length - 1;
  while (top <= bottom && m[top].every((v) => v === 0)) top++;
  while (bottom >= top && m[bottom].every((v) => v === 0)) bottom--;
  while (left <= right && m.every((row) => row[left] === 0)) left++;
  while (right >= left && m.every((row) => row[right] === 0)) right--;
  const out: Shape = [];
  for (let y = top; y <= bottom; y++) out.push(m[y].slice(left, right + 1));
  return out.length ? out : [[0]];
};

const shapeKey = (m: Shape) => m.map((r) => r.join('')).join('/');

export function orientationsOf(piece: PieceDef): Orientation[] {
  const base = coordsToShape(piece.cells);
  const set = new Map<string, Shape>();
  let cur = normalize(base);
  for (let r = 0; r < 4; r++) {
    const rot = r === 0 ? cur : normalize(rotate90(cur));
    const flip = normalize(flipH(rot));
    [rot, flip].forEach((s) => set.set(shapeKey(s), s));
    cur = rot;
  }
  return [...set.values()];
}
