/* A small TrueType reader: advance widths and glyph outlines.
 *
 * Why this exists: the document renderer needs to MEASURE text (to wrap lines)
 * and, for the SVG/JPG output, to DRAW it without depending on whatever fonts
 * a server or browser happens to have. Reading the outlines from the same
 * TTF that is embedded in the PDF means the PDF, the JPG and the on-screen
 * preview break lines in exactly the same places and look the same.
 *
 * Supports what Mulish uses: cmap formats 4 and 12, hmtx, loca (short and
 * long), simple and composite glyf outlines. Kerning is deliberately not
 * applied — jsPDF does not apply it either, and the two must agree.
 *
 * Works in Node and the browser (no Buffer, only Uint8Array/DataView).
 */

function b64ToBytes(b64) {
  if (typeof atob === 'function') {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  // eslint-disable-next-line no-undef
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

export function parseTtf(base64) {
  const bytes = b64ToBytes(base64);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (o) => dv.getUint16(o), i16 = (o) => dv.getInt16(o), u32 = (o) => dv.getUint32(o);
  const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);

  const tables = {};
  const n = u16(4);
  for (let i = 0; i < n; i++) {
    const r = 12 + i * 16;
    tables[tag(r)] = { off: u32(r + 8), len: u32(r + 12) };
  }
  const T = (t) => { if (!tables[t]) throw new Error(`TTF: missing ${t}`); return tables[t].off; };

  const head = T('head');
  const unitsPerEm = u16(head + 18);
  const locLong = i16(head + 50) === 1;
  const numGlyphs = u16(T('maxp') + 4);
  const numHM = u16(T('hhea') + 34);
  const ascender = i16(T('hhea') + 4);
  const descender = i16(T('hhea') + 6);

  const hmtx = T('hmtx');
  const advance = new Array(numGlyphs);
  let last = 0;
  for (let g = 0; g < numGlyphs; g++) {
    if (g < numHM) last = u16(hmtx + g * 4);
    advance[g] = last;
  }

  // cmap: prefer (3,10) format 12, then (3,1)/(0,x) format 4.
  const cmapOff = T('cmap');
  const map = new Map();
  const subs = u16(cmapOff + 2);
  let f4 = null, f12 = null;
  for (let i = 0; i < subs; i++) {
    const r = cmapOff + 4 + i * 8;
    const off = cmapOff + u32(r + 4);
    const fmt = u16(off);
    if (fmt === 12 && !f12) f12 = off;
    if (fmt === 4 && !f4) f4 = off;
  }
  if (f12) {
    const groups = u32(f12 + 12);
    for (let i = 0; i < groups; i++) {
      const g = f12 + 16 + i * 12;
      const s = u32(g), e = u32(g + 4), id = u32(g + 8);
      for (let c = s; c <= e; c++) map.set(c, id + (c - s));
    }
  } else if (f4) {
    const segX2 = u16(f4 + 6);
    const ends = f4 + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      const end = u16(ends + s * 2), start = u16(starts + s * 2);
      const delta = i16(deltas + s * 2), ro = u16(ranges + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let g;
        if (ro === 0) g = (c + delta) & 0xffff;
        else {
          const gi = u16(ranges + s * 2 + ro + (c - start) * 2);
          g = gi === 0 ? 0 : (gi + delta) & 0xffff;
        }
        if (g) map.set(c, g);
      }
    }
  }

  const loca = T('loca'), glyf = T('glyf');
  const locaAt = (g) => (locLong ? u32(loca + g * 4) : u16(loca + g * 2) * 2);

  /** Outline as an array of contours of {x, y, on}. Font units, y up. */
  function contours(g, depth = 0) {
    if (depth > 8 || g >= numGlyphs) return [];
    const start = locaAt(g), end = locaAt(g + 1);
    if (end <= start) return [];
    const p = glyf + start;
    const nC = i16(p);
    if (nC >= 0) {
      const endPts = [];
      for (let i = 0; i < nC; i++) endPts.push(u16(p + 10 + i * 2));
      const nPts = nC ? endPts[nC - 1] + 1 : 0;
      let q = p + 10 + nC * 2;
      q += 2 + u16(q); // instructions
      const flags = [];
      while (flags.length < nPts) {
        const f = bytes[q++];
        flags.push(f);
        if (f & 8) { let r = bytes[q++]; while (r--) flags.push(f); }
      }
      const xs = [], ys = [];
      let v = 0;
      for (const f of flags) {
        if (f & 2) { const d = bytes[q++]; v += (f & 16) ? d : -d; }
        else if (!(f & 16)) { v += i16(q); q += 2; }
        xs.push(v);
      }
      v = 0;
      for (const f of flags) {
        if (f & 4) { const d = bytes[q++]; v += (f & 32) ? d : -d; }
        else if (!(f & 32)) { v += i16(q); q += 2; }
        ys.push(v);
      }
      const out = [];
      let s = 0;
      for (const e of endPts) {
        const c = [];
        for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
        out.push(c);
        s = e + 1;
      }
      return out;
    }
    // Composite
    const out = [];
    let q = p + 10;
    for (;;) {
      const flags = u16(q), gi = u16(q + 2); q += 4;
      let dx, dy;
      if (flags & 1) { dx = i16(q); dy = i16(q + 2); q += 4; }
      else { dx = (bytes[q] << 24) >> 24; dy = (bytes[q + 1] << 24) >> 24; q += 2; }
      let a = 1, b = 0, c = 0, d = 1;
      const f2 = (o) => i16(o) / 16384;
      if (flags & 8) { a = d = f2(q); q += 2; }
      else if (flags & 0x40) { a = f2(q); d = f2(q + 2); q += 4; }
      else if (flags & 0x80) { a = f2(q); b = f2(q + 2); c = f2(q + 4); d = f2(q + 6); q += 8; }
      for (const ct of contours(gi, depth + 1)) {
        out.push(ct.map(pt => ({ x: a * pt.x + c * pt.y + dx, y: b * pt.x + d * pt.y + dy, on: pt.on })));
      }
      if (!(flags & 0x20)) break;
    }
    return out;
  }

  const pathCache = new Map();
  /** SVG path data in font units with y DOWN (already flipped), origin at the pen position. */
  function glyphPath(g) {
    if (pathCache.has(g)) return pathCache.get(g);
    let d = '';
    const r = (v) => Math.round(v);
    for (const c of contours(g)) {
      if (!c.length) continue;
      // Start on an on-curve point (or the midpoint of two off-curve points).
      let startIdx = c.findIndex(p => p.on);
      let pts = c;
      let start;
      if (startIdx === -1) {
        start = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2, on: true };
        pts = c;
        startIdx = 0;
        d += `M${r(start.x)} ${r(-start.y)}`;
        pts = [...c.slice(0), c[0]];
      } else {
        start = c[startIdx];
        pts = [...c.slice(startIdx + 1), ...c.slice(0, startIdx + 1)];
        d += `M${r(start.x)} ${r(-start.y)}`;
      }
      let prevOff = null;
      for (const p of pts) {
        if (p.on) {
          if (prevOff) { d += `Q${r(prevOff.x)} ${r(-prevOff.y)} ${r(p.x)} ${r(-p.y)}`; prevOff = null; }
          else d += `L${r(p.x)} ${r(-p.y)}`;
        } else {
          if (prevOff) {
            const mx = (prevOff.x + p.x) / 2, my = (prevOff.y + p.y) / 2;
            d += `Q${r(prevOff.x)} ${r(-prevOff.y)} ${r(mx)} ${r(-my)}`;
          }
          prevOff = p;
        }
      }
      if (prevOff) d += `Q${r(prevOff.x)} ${r(-prevOff.y)} ${r(start.x)} ${r(-start.y)}`;
      d += 'Z';
    }
    pathCache.set(g, d);
    return d;
  }

  const glyphOf = (ch) => map.get(ch.codePointAt(0)) ?? map.get(0x3f) ?? 0;

  return {
    unitsPerEm, ascender, descender,
    glyphOf,
    has: (ch) => map.has(ch.codePointAt(0)),
    advanceOf: (g) => advance[g] || 0,
    glyphPath,
  };
}
