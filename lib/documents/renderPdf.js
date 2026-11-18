import { MULISH } from './fonts';
import { iconShapes } from './renderSvg';

/* PDF backend for the canonical letter layout (letterLayout.js).
 *
 * jsPDF (already a dependency, used for the admin exports), A4 landscape,
 * millimetres. Text is real text in embedded Mulish, so it is selectable and
 * searchable; the QR code is drawn as vector squares, so it stays sharp at
 * any zoom; the logo and signature are embedded as the PNGs they are.
 *
 * `images` maps 'logo' / 'signature' to { data: <data URL or base64>, format: 'PNG' | 'JPEG' }.
 * Returns the jsPDF document; callers take .output('arraybuffer').
 */

const STYLE = { normal: 'normal', bold: 'bold', black: 'black' };

export async function renderPdf(layout, { images = {}, meta = {} } = {}) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
  doc.addFileToVFS('Mulish-Regular.ttf', MULISH.regular); doc.addFont('Mulish-Regular.ttf', 'Mulish', 'normal');
  doc.addFileToVFS('Mulish-Bold.ttf', MULISH.bold);       doc.addFont('Mulish-Bold.ttf', 'Mulish', 'bold');
  doc.addFileToVFS('Mulish-Black.ttf', MULISH.black);     doc.addFont('Mulish-Black.ttf', 'Mulish', 'black');
  doc.setProperties({
    title: meta.title || 'TNR Letter',
    subject: meta.subject || '',
    author: 'Tehreek-e-Nojawanan Roundu (TNR)',
    creator: 'TNR Document Service — https://www.mytnr.org',
    keywords: meta.keywords || '',
  });

  layout.pages.forEach((page, i) => {
    if (i > 0) doc.addPage('a4', 'landscape');
    for (const op of page.ops) {
      if (op.type === 'rect') {
        doc.setDrawColor(op.stroke); doc.setLineWidth(op.lw);
        doc.rect(op.x, op.y, op.w, op.h, 'S');
      } else if (op.type === 'box') {
        doc.setDrawColor(op.stroke || '#9CA3AF'); doc.setLineWidth(0.3);
        if (op.dash) doc.setLineDashPattern([1.2, 0.9], 0);
        doc.roundedRect(op.x, op.y, op.w, op.h, 1, 1, op.fill ? 'FD' : 'S');
        if (op.dash) doc.setLineDashPattern([], 0);
      } else if (op.type === 'line') {
        doc.setDrawColor(op.stroke); doc.setLineWidth(op.lw);
        doc.line(op.x1, op.y1, op.x2, op.y2);
      } else if (op.type === 'image') {
        const im = images[op.key];
        if (!im?.data) continue;
        const faint = op.opacity != null && op.opacity < 1 && doc.GState;
        if (faint) { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: op.opacity })); }
        doc.addImage(im.data, im.format || 'PNG', op.x, op.y, op.w, op.h, op.key, 'FAST');
        if (faint) doc.restoreGraphicsState();
      } else if (op.type === 'icon') {
        doc.setDrawColor(op.color); doc.setLineWidth(op.lw || 0.28);
        if (doc.setLineCap) doc.setLineCap('round');
        for (const g of iconShapes(op)) {
          if (g.k === 'circle') doc.circle(g.cx, g.cy, g.r, 'S');
          else if (g.k === 'ellipse') doc.ellipse(g.cx, g.cy, g.rx, g.ry, 'S');
          else if (g.k === 'rect') doc.roundedRect(g.x, g.y, g.w, g.h, 0.25, 0.25, 'S');
          else doc.line(g.x1, g.y1, g.x2, g.y2);
        }
        if (doc.setLineCap) doc.setLineCap('butt');
      } else if (op.type === 'qr') {
        const k = op.modules.length, s = op.size / k;
        doc.setFillColor(op.color || '#0B1F17');
        for (let r = 0; r < k; r++) {
          let c = 0;
          while (c < k) {
            if (!op.modules[r][c]) { c++; continue; }
            let e = c; while (e < k && op.modules[r][e]) e++;
            // A hair of overlap so no hairline seams appear between modules.
            doc.rect(op.x + c * s, op.y + r * s, (e - c) * s + 0.02, s + 0.02, 'F');
            c = e;
          }
        }
      } else if (op.type === 'text') {
        doc.setFont('Mulish', STYLE[op.font] || 'normal');
        doc.setFontSize(op.size);
        doc.setTextColor(op.color);
        doc.text(op.str, op.x, op.y, op.ls ? { charSpace: op.ls } : undefined);
      }
    }
  });
  return doc;
}
