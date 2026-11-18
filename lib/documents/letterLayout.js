import { parseTtf } from './ttf';
import { MULISH } from './fonts';

/* ── The canonical TNR letter layout ─────────────────────────────────────────
 *
 * ONE function decides where every line, rule, image and QR module of an
 * official TNR letter goes. Its output — a list of positioned drawing
 * operations per page, in millimetres — is handed to two thin backends:
 *
 *   renderPdf  → jsPDF, real selectable text in embedded Mulish
 *   renderSvg  → SVG with the same glyphs as outlines; the on-screen preview,
 *                and the source of the JPG (rasterised by sharp on the
 *                server, or by the browser's canvas as a fallback)
 *
 * Neither backend makes a layout decision, so the PDF and the JPG cannot
 * drift apart: they are two pictures of the same list.
 *
 * The design is the TNR Membership Certificate's (app/member/certificates):
 * A4 landscape, white, gold outer rule at 8 mm and pale-green inner rule at
 * 10 mm, centred logo, TEHREEK-E-NOJAWANAN ROUNDU tracked wide in green,
 * ROUNDU · GILGIT-BALTISTAN in grey, the title in heavy green with a short
 * gold rule under it, and the three-part footer — QR left, "Issued on"
 * centre, signature right. A letter carries more text than a certificate, so
 * the body is set as left-aligned paragraphs in a centred column; the title
 * is a little smaller to make room. If a letter will not fit legibly on one
 * page (body type is never set below 9.5 pt), it continues onto a second
 * page in the same frame and the footer moves to the last page.
 */

export const PAGE = { w: 297, h: 210 };
const PT = 0.352778; // mm per point

export const LETTER_COLORS = {
  gold: '#C9A227',          // certificate accent_gold default
  green: '#0B3D2E',         // certificate accent_green default — title, org line
  nameGreen: '#0B6B4F',     // certificate name colour
  innerRule: '#B6D2C6',     // the certificate's #0B6B4F at 27% on white
  ink: '#1F2933',
  body: '#4B5563',          // certificate body text (gray-600)
  muted: '#9CA3AF',         // certificate secondary text (gray-400)
  label: '#6B7280',         // gray-500
  draft: '#B42318',
  contact: '#111111',       // CONTACT_COLOR in lib/certificateDefaults.js — references and website · email row
};

let FONTS = null;
export function fonts() {
  if (!FONTS) {
    FONTS = { normal: parseTtf(MULISH.regular), bold: parseTtf(MULISH.bold), black: parseTtf(MULISH.black) };
  }
  return FONTS;
}

/** Width of a string in mm. Letter-spacing (mm) is added between characters, as jsPDF's charSpace does. */
export function textWidth(str, font = 'normal', size = 10, ls = 0) {
  const f = fonts()[font];
  let u = 0;
  const chars = [...String(str)];
  for (const ch of chars) u += f.advanceOf(f.glyphOf(ch));
  return (u / f.unitsPerEm) * size * PT + (chars.length ? ls * chars.length : 0);
}

/* ── Inline markup ──────────────────────────────────────────────────────────
 *   **text**  bold
 *   ==text==  bold, in the certificate's name green (used for the member's name)
 * Everything else is plain. No HTML is ever interpreted. */
export function parseRich(text) {
  const segs = [];
  const re = /(\*\*([^*]+)\*\*|==([^=]+)==)/g;
  let last = 0, m;
  const s = String(text || '');
  while ((m = re.exec(s))) {
    if (m.index > last) segs.push({ t: s.slice(last, m.index) });
    if (m[2] !== undefined) segs.push({ t: m[2], b: true });
    else segs.push({ t: m[3], b: true, g: true });
    last = re.lastIndex;
  }
  if (last < s.length) segs.push({ t: s.slice(last) });
  return segs;
}

/** Greedy word wrap of rich segments to a width. Returns lines of runs. */
function wrapRich(segs, width, size) {
  // Tokens: words and the spaces after them, each carrying its style.
  const toks = [];
  for (const sg of segs) {
    const parts = sg.t.split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      toks.push({ t: p.replace(/\s+/g, ' '), b: !!sg.b, g: !!sg.g, space: /^\s+$/.test(p) });
    }
  }
  const lines = [];
  let line = [], w = 0;
  const fontOf = (tk) => (tk.b ? 'bold' : 'normal');
  const flush = () => {
    while (line.length && line[line.length - 1].space) line.pop();
    if (line.length) lines.push(line);
    line = []; w = 0;
  };
  for (const tk of toks) {
    const tw = textWidth(tk.t, fontOf(tk), size);
    if (tk.space) { if (line.length) { line.push({ ...tk, w: tw }); w += tw; } continue; }
    if (w + tw > width && line.length) flush();
    if (tw > width) {
      // A single word longer than the line (a URL): break it by characters.
      let chunk = '';
      for (const ch of tk.t) {
        if (textWidth(chunk + ch, fontOf(tk), size) > width && chunk) {
          line.push({ ...tk, t: chunk, w: textWidth(chunk, fontOf(tk), size) }); flush(); chunk = '';
        }
        chunk += ch;
      }
      if (chunk) { const cw = textWidth(chunk, fontOf(tk), size); line.push({ ...tk, t: chunk, w: cw }); w += cw; }
      continue;
    }
    line.push({ ...tk, w: tw }); w += tw;
  }
  flush();
  // Merge adjacent runs of the same style into one text op each.
  return lines.map((ln) => {
    const runs = [];
    for (const tk of ln) {
      const prev = runs[runs.length - 1];
      if (prev && prev.b === tk.b && prev.g === tk.g) { prev.t += tk.t; prev.w += tk.w; }
      else runs.push({ t: tk.t, b: tk.b, g: tk.g, w: tk.w });
    }
    return runs;
  });
}

/**
 * Lay out one letter.
 *
 * @param {object} m  the letter model (see lib/endorsements.js → letterModel)
 *   m.title, m.org1, m.org2, m.reference, m.date, m.salutation, m.subject,
 *   m.paragraphs (strings with inline markup), m.closing,
 *   m.qr  (2-D boolean module matrix) | null,  m.scanLabel, m.refCaption,
 *   m.issuedLabel, m.issuedDate,
 *   m.signature { has: bool, name, title, org }, m.draft (bool), m.colors
 * @param {object} assets  { logo: {w,h}, signature: {w,h} } — pixel sizes, for aspect ratios
 * @returns {{ page, pages: Array<{ ops: object[] }>, bodySize: number }}
 */
export function layoutLetter(m, assets = {}) {
  const C = { ...LETTER_COLORS, ...(m.colors || {}) };
  const X0 = 33.5, X1 = PAGE.w - 33.5, W = X1 - X0;
  const CX = PAGE.w / 2;
  const FOOT_TOP = 161;      // nothing in the body may cross this line
  const BODY_SIZES = [10.5, 10, 9.5];

  const text = (str, x, y, o = {}) => ({
    type: 'text', str: String(str), x, y,
    font: o.font || 'normal', size: o.size || 10, color: o.color || C.body, ls: o.ls || 0,
  });
  const centred = (str, y, o = {}) => {
    const w = textWidth(str, o.font || 'normal', o.size || 10, o.ls || 0);
    return text(str, CX - w / 2 + (o.ls ? o.ls / 2 : 0), y, o);
  };
  const frame = () => [
    { type: 'rect', x: 8, y: 8, w: PAGE.w - 16, h: PAGE.h - 16, stroke: C.gold, lw: 0.53 },
    { type: 'rect', x: 10, y: 10, w: PAGE.w - 20, h: PAGE.h - 20, stroke: C.innerRule, lw: 0.26 },
    // Faint TNR logo in the centre, behind everything else on the page.
    ...(m.watermark === false ? [] : [{ type: 'image', key: 'logo', x: CX - 46, y: 70, w: 92, h: 92, opacity: 0.09 }]),
  ];

  /* Masthead + title + reference row + salutation + subject. Returns the y
     where the body may start. */
  function masthead(ops, compact) {
    if (!compact) {
      ops.push({ type: 'image', key: 'logo', x: CX - 10.5, y: 15, w: 21, h: 21 });
      ops.push(centred(m.org1, 41.2, { font: 'black', size: 10, color: C.green, ls: 0.7 }));
      ops.push(centred(m.org2, 45.3, { size: 8, color: C.muted, ls: 0.28 }));
      // Heading (e.g. TO WHOM IT MAY CONCERN), shrunk if a custom one is long.
      const heading = m.heading || m.title;
      let hs = 24;
      while (hs > 16 && textWidth(heading, 'black', hs) > W) hs -= 1;
      ops.push(centred(heading, 56.5, { font: 'black', size: hs, color: C.green }));
      ops.push({ type: 'line', x1: CX - 30, y1: 60.2, x2: CX + 30, y2: 60.2, stroke: C.gold, lw: 0.53 });
    } else {
      ops.push({ type: 'image', key: 'logo', x: CX - 6.5, y: 14, w: 13, h: 13 });
      ops.push(centred(m.org1, 31.5, { font: 'black', size: 9, color: C.green, ls: 0.63 }));
    }

    // Reference (left) and date (right), on one line.
    const yRef = compact ? 39 : 68;
    const refLabel = 'Reference: ';
    ops.push(text(refLabel, X0, yRef, { size: 9.5, color: C.label }));
    ops.push(text(m.reference, X0 + textWidth(refLabel, 'normal', 9.5), yRef,
      { font: 'bold', size: 9.5, color: m.reference.startsWith('TNR/') ? C.contact : C.draft }));
    const dateStr = m.date;
    const dateLabel = 'Date: ';
    const dw = textWidth(dateStr, 'bold', 9.5);
    ops.push(text(dateStr, X1 - dw, yRef, { font: 'bold', size: 9.5, color: C.ink }));
    ops.push(text(dateLabel, X1 - dw - textWidth(dateLabel, 'normal', 9.5), yRef, { size: 9.5, color: C.label }));
    if (compact) return yRef + 9;

    let y = yRef + 8;
    for (const ln of m.salutation) {
      ops.push(text(ln, X0, y, { font: 'bold', size: 10.5, color: C.ink }));
      y += 5;
    }
    y += 1.6;
    // Subject, bold, wraps if long.
    const subj = wrapRich(parseRich(m.subject), W, 10.5);
    for (const runs of subj) {
      let x = X0;
      for (const r of runs) {
        ops.push(text(r.t, x, y, { font: 'bold', size: 10.5, color: r.g ? C.nameGreen : C.ink }));
        x += r.w;
      }
      y += 5;
    }
    return y + 3.2;
  }

  function footer(ops) {
    // LEFT — QR, caption, reference
    const qx = 18, qy = 160.5, qs = 21.2;
    if (m.qr) ops.push({ type: 'qr', x: qx, y: qy, size: qs, modules: m.qr });
    else if (m.qrSample) {
      // Draft preview only: a pale sample code showing where the real one goes.
      // It encodes a page that verifies nothing, and is greyed so it cannot be
      // mistaken for the real, issued code.
      ops.push({ type: 'qr', x: qx, y: qy, size: qs, modules: m.qrSample, color: '#C9CED2' });
      const t = 'SAMPLE';
      ops.push(text(t, qx + qs / 2 - textWidth(t, 'black', 7, 0.3) / 2, qy + qs / 2 + 1.2, { font: 'black', size: 7, color: C.draft, ls: 0.3 }));
    } else {
      ops.push({ type: 'box', x: qx, y: qy, w: qs, h: qs, stroke: C.muted, dash: true });
      ops.push(text('QR on issue', qx + qs / 2 - textWidth('QR on issue', 'normal', 6.5) / 2, qy + qs / 2 + 1, { size: 6.5, color: C.muted }));
    }
    ops.push(text(m.scanLabel, qx, qy + qs + 3.2, { size: 6.5, color: C.muted, ls: 0.15 }));
    // The reference under the QR is red and bold once issued (same red as the contact row).
    if (m.refCaption.startsWith('TNR/')) ops.push(text(m.refCaption, qx, qy + qs + 6.6, { font: 'bold', size: 7, color: C.contact }));
    else ops.push(text(m.refCaption, qx, qy + qs + 6.4, { size: 6.5, color: C.label }));

    // CENTRE — Issued on
    ops.push(centred(m.issuedLabel, 186, { size: 9, color: C.label }));
    ops.push(centred(m.issuedDate, 190.6, { font: 'bold', size: 9, color: C.green }));

    // RIGHT — signature
    const sx = PAGE.w - 18 - 25; // centre of a 50 mm block ending at the 18 mm margin
    const sig = assets.signature;
    if (m.signature.has && sig?.w && sig?.h) {
      const h = 14, w = Math.min(46, (sig.w / sig.h) * h);
      ops.push({ type: 'image', key: 'signature', x: sx - w / 2, y: 178.8 - h, w, h });
    } else {
      ops.push({ type: 'box', x: sx - 22, y: 166, w: 44, h: 11, stroke: C.muted, dash: true });
      const t = 'Signature applied on approval';
      ops.push(text(t, sx - textWidth(t, 'normal', 6.5) / 2, 172.6, { size: 6.5, color: C.muted }));
    }
    ops.push({ type: 'line', x1: sx - 25, y1: 179.6, x2: sx + 25, y2: 179.6, stroke: C.gold, lw: 0.26 });
    const nm = m.signature.name || '';
    ops.push(text(nm, sx - textWidth(nm, 'bold', 8.5) / 2, 183.8, { font: 'bold', size: 8.5, color: C.green }));
    const ti = m.signature.title || '';
    ops.push(text(ti, sx - textWidth(ti, 'normal', 7.5) / 2, 187.3, { size: 7.5, color: C.label }));
    const og = m.signature.org || '';
    if (og) ops.push(text(og, sx - textWidth(og, 'normal', 7.5) / 2, 190.6, { size: 7.5, color: C.label }));
  }

  /* Bottom row inside the frame: a gold hairline, then
       (globe) www.mytnr.org   |   (envelope) info@mytnr.org
     centred, bold, in red. Sits below every footer element (lowest: 190.6)
     and above the inner frame rule (200). */
  const CONTACT_Y = 197.8;            // baseline
  function contactRow(ops) {
    const ct = m.contact;
    if (!ct) return;
    ops.push({ type: 'line', x1: 18, y1: 193.4, x2: PAGE.w - 18, y2: 193.4, stroke: C.gold, lw: 0.2 });
    const SZ = 8.5, ICON = 3.1, GAP = 1.4, SEP = 4.2;
    const parts = [];
    if (ct.website) parts.push({ icon: 'globe', str: ct.website });
    if (ct.email) parts.push({ icon: 'mail', str: ct.email });
    const widths = parts.map(p => ICON + GAP + textWidth(p.str, 'bold', SZ));
    const sepW = textWidth('|', 'normal', SZ);
    const total = widths.reduce((a, b) => a + b, 0) + (parts.length - 1) * (SEP * 2 + sepW);
    let x = CX - total / 2;
    const iconTop = CONTACT_Y - SZ * PT * 0.72 - (ICON - SZ * PT * 0.72) / 2; // icon centred on the cap height
    parts.forEach((p, i) => {
      if (i > 0) { x += SEP; ops.push(text('|', x, CONTACT_Y, { size: SZ, color: C.contact })); x += sepW + SEP; }
      ops.push({ type: 'icon', name: p.icon, x, y: iconTop, size: ICON, color: C.contact, lw: 0.28 });
      x += ICON + GAP;
      ops.push(text(p.str, x, CONTACT_Y, { font: 'bold', size: SZ, color: C.contact }));
      x += textWidth(p.str, 'bold', SZ);
    });
  }

  function draftMark(ops) {
    if (!m.draft) return;
    const t = 'DRAFT — NOT VALID';
    ops.push(text(t, PAGE.w - 18 - textWidth(t, 'black', 8, 0.4), 18.5, { font: 'black', size: 8, color: C.draft, ls: 0.4 }));
  }

  // Body as blocks: paragraphs, then the closing line.
  const blocks = [...m.paragraphs.filter(p => String(p).trim()), m.closing].filter(Boolean);

  function setBody(size) {
    const lh = size * PT * 1.48;
    const gap = size * PT * 0.95;
    return blocks.map((p, i) => ({
      lines: wrapRich(parseRich(p), W, size),
      gapAfter: i === blocks.length - 1 ? 0 : gap,
      lh,
      size,
    }));
  }
  const height = (bs) => bs.reduce((h, b) => h + b.lines.length * b.lh + b.gapAfter, 0);

  // Try one page at decreasing sizes.
  const probe = [];
  const bodyTop = masthead(probe, false);
  let chosen = null, size = BODY_SIZES[0];
  for (const s of BODY_SIZES) {
    const bs = setBody(s);
    if (bodyTop + height(bs) - bs[0].lh * 0.25 <= FOOT_TOP - 3) { chosen = bs; size = s; break; }
  }

  const drawLines = (ops, lines, y, lh, sz) => {
    for (const runs of lines) {
      let x = X0;
      for (const r of runs) {
        ops.push(text(r.t, x, y, { font: r.b ? 'bold' : 'normal', size: sz, color: r.g ? C.nameGreen : (r.b ? C.ink : C.body) }));
        x += r.w;
      }
      y += lh;
    }
    return y;
  };

  const pages = [];
  if (chosen) {
    const ops = [...frame(), ...probe];
    let y = bodyTop + chosen[0].lh * 0.75;
    for (const b of chosen) { y = drawLines(ops, b.lines, y, b.lh, b.size) + b.gapAfter; }
    footer(ops);
    draftMark(ops);
    pages.push({ ops });
  } else {
    // Two (or more) pages at the largest size. Flow line by line.
    size = BODY_SIZES[0];
    const bs = setBody(size);
    const flat = [];
    bs.forEach((b) => b.lines.forEach((ln, i) => flat.push({ runs: ln, lh: b.lh, gap: i === b.lines.length - 1 ? b.gapAfter : 0 })));
    let ops = [...frame(), ...probe];
    let y = bodyTop + bs[0].lh * 0.75;
    const LIMIT_FIRST = PAGE.h - 25;    // page 1 has no footer, only a "continued" note (above the contact row)
    let pageIdx = 0;
    for (const ln of flat) {
      const limit = LIMIT_FIRST;
      if (y > limit) {
        ops.push(centred('Continued on the next page', PAGE.h - 19.6, { size: 7.5, color: C.muted }));
        draftMark(ops);
        pages.push({ ops });
        pageIdx++;
        ops = [...frame()];
        y = masthead(ops, true) + bs[0].lh * 0.75;
      }
      y = drawLines(ops, [ln.runs], y, ln.lh, size) + ln.gap;
    }
    // The last page must leave room for the footer; if it does not, add one more page for it.
    if (y > FOOT_TOP) {
      draftMark(ops);
      pages.push({ ops });
      ops = [...frame()];
      masthead(ops, true);
    }
    footer(ops);
    draftMark(ops);
    pages.push({ ops });
  }

  // Contact row (website · email, in red) on every page, and "Page n of N"
  // right-aligned in the same row on multi-page letters.
  pages.forEach((p, i) => {
    contactRow(p.ops);
    if (pages.length > 1) {
      const t = `Page ${i + 1} of ${pages.length}`;
      p.ops.push(text(t, PAGE.w - 18 - textWidth(t, 'normal', 6.5), CONTACT_Y, { size: 6.5, color: C.muted }));
    }
  });
  return { page: PAGE, pages, bodySize: size };
}

/** Bounding boxes of text ops (mm), for overlap and clipping checks in tests. */
export function textBox(op) {
  const w = textWidth(op.str, op.font, op.size, op.ls);
  const asc = op.size * PT * 0.78, desc = op.size * PT * 0.22;
  return { x0: op.x, x1: op.x + w, y0: op.y - asc, y1: op.y + desc };
}
