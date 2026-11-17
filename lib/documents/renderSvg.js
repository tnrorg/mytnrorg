import { fonts } from './letterLayout';

/* SVG backend for the canonical letter layout (letterLayout.js).
 *
 * Text is drawn as glyph OUTLINES read from the embedded Mulish TTF — not as
 * <text> — so the picture does not depend on which fonts the machine that
 * rasterises it happens to have. That is what lets the server turn this SVG
 * into the JPG (sharp/librsvg has no Mulish) and still match the PDF exactly.
 * Each glyph is defined once in <defs> and placed with <use>.
 *
 * Pages are stacked vertically with a gap when there is more than one, so a
 * two-page letter is still one image.
 *
 * `images` maps an image key ('logo', 'signature') to an href — a data: URL
 * for the server/JPG path (an SVG rasterised from a string can load nothing
 * external), or an ordinary URL for an on-screen preview.
 */

const PT = 0.352778;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => Number(v.toFixed(3));

export function renderSvg(layout, { images = {}, widthPx = null, gapMm = 6, background = '#FFFFFF' } = {}) {
  const F = fonts();
  const { w: W, h: H } = layout.page;
  const total = layout.pages.length * H + (layout.pages.length - 1) * gapMm;
  const used = new Map(); // id -> path
  const body = [];

  layout.pages.forEach((page, pi) => {
    const oy = pi * (H + gapMm);
    body.push(`<g transform="translate(0 ${n(oy)})">`);
    body.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${background}"/>`);
    for (const op of page.ops) {
      if (op.type === 'rect') {
        body.push(`<rect x="${n(op.x)}" y="${n(op.y)}" width="${n(op.w)}" height="${n(op.h)}" fill="none" stroke="${op.stroke}" stroke-width="${op.lw}"/>`);
      } else if (op.type === 'box') {
        body.push(`<rect x="${n(op.x)}" y="${n(op.y)}" width="${n(op.w)}" height="${n(op.h)}" rx="1" fill="${op.fill || 'none'}" stroke="${op.stroke || 'none'}" stroke-width="0.3"${op.dash ? ' stroke-dasharray="1.2 0.9"' : ''}/>`);
      } else if (op.type === 'line') {
        body.push(`<line x1="${n(op.x1)}" y1="${n(op.y1)}" x2="${n(op.x2)}" y2="${n(op.y2)}" stroke="${op.stroke}" stroke-width="${op.lw}"/>`);
      } else if (op.type === 'image') {
        const href = images[op.key];
        if (href) body.push(`<image x="${n(op.x)}" y="${n(op.y)}" width="${n(op.w)}" height="${n(op.h)}" preserveAspectRatio="xMidYMid meet" href="${esc(href)}" xlink:href="${esc(href)}"/>`);
      } else if (op.type === 'qr') {
        const k = op.modules.length;
        const s = op.size / k;
        let d = '';
        for (let r = 0; r < k; r++) {
          let c = 0;
          while (c < k) {
            if (!op.modules[r][c]) { c++; continue; }
            let e = c; while (e < k && op.modules[r][e]) e++;
            d += `M${n(op.x + c * s)} ${n(op.y + r * s)}h${n((e - c) * s)}v${n(s)}h${n(-(e - c) * s)}z`;
            c = e;
          }
        }
        body.push(`<path d="${d}" fill="${op.color || '#0B1F17'}" shape-rendering="crispEdges"/>`);
      } else if (op.type === 'text') {
        const f = F[op.font] || F.normal;
        const scale = (op.size * PT) / f.unitsPerEm;
        const key = { normal: 'n', bold: 'b', black: 'k' }[op.font] || 'n';
        let x = op.x;
        const uses = [];
        for (const ch of op.str) {
          const g = f.glyphOf(ch);
          const d = f.glyphPath(g);
          if (d) {
            const id = `g${key}${g}`;
            if (!used.has(id)) used.set(id, d);
            uses.push(`<use href="#${id}" xlink:href="#${id}" transform="translate(${n(x)} ${n(op.y)}) scale(${scale.toFixed(6)})"/>`);
          }
          x += f.advanceOf(g) * scale + (op.ls || 0);
        }
        if (uses.length) body.push(`<g fill="${op.color}">${uses.join('')}</g>`);
      }
    }
    body.push('</g>');
  });

  const defs = [...used.entries()].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('');
  const wAttr = widthPx ? ` width="${widthPx}" height="${Math.round((widthPx * total) / W)}"` : ` width="${W}mm" height="${total}mm"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"${wAttr} viewBox="0 0 ${W} ${n(total)}">` +
    `<defs>${defs}</defs>${body.join('')}</svg>`;
}
