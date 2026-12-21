// Minimal TrueType reader: enough to turn the wordmark's letters into SVG
// outlines (cmap format 4, hmtx, loca, simple glyf glyphs). No dependencies.

import { readFileSync } from 'node:fs';

export function loadFont(path) {
  const buf = readFileSync(path);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const u16 = (o) => dv.getUint16(o);
  const i16 = (o) => dv.getInt16(o);
  const u32 = (o) => dv.getUint32(o);

  const tables = {};
  const numTables = u16(4);
  for (let i = 0; i < numTables; i++) {
    const o = 12 + i * 16;
    const tag = String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
    tables[tag] = u32(o + 8);
  }
  const head = tables.head;
  const unitsPerEm = u16(head + 18);
  const longLoca = i16(head + 50) === 1;
  const numHMetrics = u16(tables.hhea + 34);
  const ascender = i16(tables.hhea + 4);

  // cmap: Windows Unicode BMP (3,1) format 4.
  let sub = null;
  const cmap = tables.cmap;
  for (let i = 0; i < u16(cmap + 2); i++) {
    const o = cmap + 4 + i * 8;
    if (u16(o) === 3 && u16(o + 2) === 1) sub = cmap + u32(o + 4);
  }
  if (sub === null || u16(sub) !== 4) throw new Error('no cmap format 4');
  const segX2 = u16(sub + 6);
  const ends = sub + 14;
  const starts = ends + segX2 + 2;
  const deltas = starts + segX2;
  const ranges = deltas + segX2;
  const glyphIndex = (code) => {
    for (let s = 0; s < segX2 / 2; s++) {
      const end = u16(ends + s * 2);
      if (code > end) continue;
      const start = u16(starts + s * 2);
      if (code < start) return 0;
      const delta = i16(deltas + s * 2);
      const ro = u16(ranges + s * 2);
      if (ro === 0) return (code + delta) & 0xffff;
      const g = u16(ranges + s * 2 + ro + (code - start) * 2);
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };

  const advance = (g) => u16(tables.hmtx + Math.min(g, numHMetrics - 1) * 4);
  const loca = (g) =>
    longLoca ? u32(tables.loca + g * 4) : u16(tables.loca + g * 2) * 2;

  /** Contours of a simple glyph: arrays of {x, y, on}. Font units, y up. */
  function contours(g) {
    const start = tables.glyf + loca(g);
    if (loca(g + 1) === loca(g)) return [];
    const n = i16(start);
    if (n < 0) throw new Error(`glyph ${g} is composite`);
    const endPts = [];
    for (let i = 0; i < n; i++) endPts.push(u16(start + 10 + i * 2));
    const count = endPts[n - 1] + 1;
    let p = start + 10 + n * 2;
    p += 2 + u16(p); // skip instructions
    const flags = [];
    while (flags.length < count) {
      const f = buf[p++];
      flags.push(f);
      if (f & 8) {
        const rep = buf[p++];
        for (let k = 0; k < rep; k++) flags.push(f);
      }
    }
    const read = (shortBit, sameBit) => {
      const out = [];
      let v = 0;
      for (const f of flags) {
        if (f & shortBit) {
          const d = buf[p++];
          v += f & sameBit ? d : -d;
        } else if (!(f & sameBit)) {
          v += i16(p);
          p += 2;
        }
        out.push(v);
      }
      return out;
    };
    const xs = read(2, 16);
    const ys = read(4, 32);
    const result = [];
    let first = 0;
    for (const last of endPts) {
      const c = [];
      for (let i = first; i <= last; i++)
        c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
      result.push(c);
      first = last + 1;
    }
    return result;
  }

  return { unitsPerEm, ascender, glyphIndex, advance, contours };
}

/**
 * SVG path data for a glyph, scaled and placed with its origin (baseline,
 * left side bearing point) at (ox, oy) in SVG coordinates (y down).
 */
export function glyphPath(font, g, ox, oy, scale) {
  const fmt = (n) => Math.round(n * 100) / 100;
  const X = (x) => fmt(ox + x * scale);
  const Y = (y) => fmt(oy - y * scale);
  let d = '';
  for (const c of font.contours(g)) {
    if (!c.length) continue;
    // Start on an on-curve point (or the midpoint of two off-curve points).
    let startIdx = c.findIndex((pt) => pt.on);
    let pts;
    if (startIdx === -1) {
      const a = c[0];
      const b = c[1];
      pts = [
        { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true },
        ...c.slice(1),
        c[0],
      ];
    } else {
      pts = [...c.slice(startIdx), ...c.slice(0, startIdx)];
    }
    d += `M${X(pts[0].x)} ${Y(pts[0].y)}`;
    const n = pts.length;
    for (let i = 1; i <= n; i++) {
      const pt = pts[i % n];
      if (pt.on) {
        d += `L${X(pt.x)} ${Y(pt.y)}`;
        continue;
      }
      const next = pts[(i + 1) % n];
      const end = next.on
        ? next
        : { x: (pt.x + next.x) / 2, y: (pt.y + next.y) / 2 };
      d += `Q${X(pt.x)} ${Y(pt.y)} ${X(end.x)} ${Y(end.y)}`;
      if (next.on) i++;
    }
    d += 'Z';
  }
  return d;
}
