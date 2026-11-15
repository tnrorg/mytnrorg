'use client';
import { derive, disclaimer, attribution, figureLabel, fmtInt, fmt1, CLASSIFICATIONS, ucColor } from '@/lib/population';

/* Downloadable population reports — built in the browser from the same
 * published figures the page shows, with the same derive() totals, so a
 * download can never disagree with the screen.
 *
 * Every format carries, in its body and not only in a filename:
 *   • the classification line — "2026 Projected Population — Not an Official
 *     Census Count." for a projection
 *   • the source attribution, prepared-by and reference date
 *   • when it was downloaded and from where
 */

const SITE = 'https://www.mytnr.org/statistics/population';
const stamp = () => new Date().toISOString().slice(0, 10);
const slug = (ds) => `roundu-population-${ds?.reference_year || ''}-${(ds?.classification || 'projection')}`;

function header(ds) {
  return [
    `Roundu Population Statistics — ${figureLabel(ds)}`,
    disclaimer(ds),
    attribution(ds),
    `Classification: ${CLASSIFICATIONS[ds?.classification]?.label || 'Projection'} · Reference year: ${ds?.reference_year}`,
    `Downloaded ${stamp()} from ${SITE}`,
  ];
}

function table(ds, figures) {
  const { rows, totals } = derive(figures);
  const head = ['Union Council', `${ds.reference_year} ${CLASSIFICATIONS[ds.classification]?.badge || 'Projected'} Population`,
    'Share (%)', 'Area (km²)', 'People per km²', 'Settlements'];
  const body = rows.map(r => [r.source_uc_name, r.population, r.share ?? '', r.area_km2 ?? '', r.density_shown ?? '', r.settlements ?? '']);
  const total = ['TOTAL', totals.population, 100, totals.area_km2 ?? '', totals.density === null ? '' : Math.round(totals.density), totals.settlements ?? ''];
  return { head, body, total, totals };
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** CSV — with the disclaimer and source as leading comment rows. */
export function csvReport(ds, figures) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const { head, body, total } = table(ds, figures);
  const lines = [
    ...header(ds).map(l => `# ${l}`),
    '',
    head.map(esc).join(','),
    ...body.map(r => r.map(esc).join(',')),
    total.map(esc).join(','),
    '',
    `# Density = projected population ÷ mapped Union Council area. It is not the density inside individual settlements.`,
  ];
  // BOM so Excel opens the km² and Urdu characters correctly.
  const text = '﻿' + lines.join('\r\n');
  download(new Blob([text], { type: 'text/csv;charset=utf-8' }), `${slug(ds)}.csv`);
  return text;
}

/** Excel workbook — the table sheet and a Source & Methodology sheet. */
export async function xlsxReport(ds, figures) {
  const XLSX = await import('xlsx');
  const { head, body, total } = table(ds, figures);
  const top = header(ds).map(l => [l]);
  const sheet = XLSX.utils.aoa_to_sheet([...top, [], head, ...body, total]);
  sheet['!cols'] = [{ wch: 24 }, { wch: 26 }, { wch: 11 }, { wch: 12 }, { wch: 15 }, { wch: 12 }];
  const src = XLSX.utils.aoa_to_sheet([
    ['Source & Methodology'], [],
    ['Dataset', ds.title],
    ['Classification', CLASSIFICATIONS[ds.classification]?.long || ds.classification],
    ['Reference year', ds.reference_year],
    ['Source organisation', ds.source_organization || ''],
    ['Prepared by', ds.prepared_by || ''],
    ['Prepared on', ds.prepared_on || ''],
    ['Methodology', ds.methodology || ''],
    ['Statement', disclaimer(ds)],
    ['Attribution', attribution(ds)],
    ['Density note', 'Density is projected population divided by mapped Union Council area; it does not describe population concentration inside individual settlements.'],
    ['Boundaries', ds.boundary_source ? `Verified boundary data: ${ds.boundary_source}` : 'No verified Union Council boundary geometry is held; no boundaries are included.'],
    ['Downloaded', `${stamp()} from ${SITE}`],
  ]);
  src['!cols'] = [{ wch: 20 }, { wch: 110 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Population by UC');
  XLSX.utils.book_append_sheet(wb, src, 'Source & Methodology');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${slug(ds)}.xlsx`);
  return wb;
}

/** One-page PDF summary with the disclaimer on every page. */
export async function pdfReport(ds, figures) {
  const { default: jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const green = [10, 61, 44], gold = [200, 154, 43], ink = [23, 33, 28], muted = [100, 113, 105];
  const { head, body, total, totals } = table(ds, figures);

  doc.setFillColor(...green); doc.rect(0, 0, W, 92, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(19);
  doc.text('Roundu Population Statistics', 40, 44);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
  doc.text(`${figureLabel(ds)} · ${ds.title}`, 40, 66);

  // The statement, boxed in gold so it cannot be missed or cropped off.
  doc.setDrawColor(...gold); doc.setFillColor(252, 247, 233); doc.setLineWidth(1);
  doc.roundedRect(40, 108, W - 80, 30, 4, 4, 'FD');
  doc.setTextColor(122, 93, 16); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(disclaimer(ds), W / 2, 127, { align: 'center' });

  // Totals
  const cards = [
    ['Projected population', fmtInt(totals.population)],
    ['Union Councils', String(totals.ucs)],
    ['Mapped area', totals.area_km2 === null ? '—' : `${fmtInt(totals.area_km2)} km²`],
    ['People per km²', totals.density === null ? '—' : `≈ ${Math.round(totals.density)}`],
    ['Settlements', totals.settlements === null ? '—' : String(totals.settlements)],
  ];
  if (ds.classification !== 'projection') cards[0][0] = `${CLASSIFICATIONS[ds.classification]?.badge || ''} population`;
  const cw = (W - 80 - 4 * 8) / 5;
  cards.forEach(([l, v], i) => {
    const x = 40 + i * (cw + 8);
    doc.setDrawColor(225, 230, 226); doc.setFillColor(255, 255, 255); doc.roundedRect(x, 152, cw, 52, 4, 4, 'FD');
    doc.setTextColor(...green); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(v.replace('≈', '~'), x + cw / 2, 176, { align: 'center' });
    doc.setTextColor(...muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(l.toUpperCase(), x + cw / 2, 193, { align: 'center', maxWidth: cw - 8 });
  });

  autoTable(doc, {
    startY: 222,
    head: [head.map(h => h.replace('km²', 'km2'))],
    body: body.map(r => [r[0], fmtInt(r[1]), r[2] === '' ? '—' : fmt1(r[2]), r[3] === '' ? '—' : fmtInt(r[3]), r[4] === '' ? '—' : fmtInt(r[4]), r[5] === '' ? '—' : r[5]]),
    foot: [[total[0], fmtInt(total[1]), '100.0', total[3] === '' ? '—' : fmtInt(total[3]), total[4] === '' ? '—' : `~${total[4]}`, total[5] === '' ? '—' : String(total[5])]
      .map((v, i) => ({ content: v, styles: { halign: i === 0 ? 'left' : 'right' } }))],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9.5, textColor: ink, cellPadding: 5 },
    headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [244, 236, 214], textColor: green, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    margin: { left: 40, right: 40, bottom: 60 },
    // Each Union Council's colour, as on the page, before its name.
    didParseCell: (h) => { if (h.section === 'body' && h.column.index === 0) h.cell.styles.cellPadding = { top: 5, bottom: 5, right: 5, left: 16 }; },
    didDrawCell: (h) => {
      if (h.section !== 'body' || h.column.index !== 0) return;
      doc.setFillColor(ucColor(figures[h.row.index], h.row.index));
      doc.roundedRect(h.cell.x + 5, h.cell.y + h.cell.height / 2 - 3.5, 7, 7, 1.5, 1.5, 'F');
    },
  });

  let y = doc.lastAutoTable.finalY + 22;
  const para = (title, text) => {
    if (!text) return;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...green);
    if (y > 760) { doc.addPage(); y = 60; }
    doc.text(title, 40, y); y += 14;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...ink);
    const lines = doc.splitTextToSize(text, W - 80);
    for (const l of lines) { if (y > 780) { doc.addPage(); y = 60; } doc.text(l, 40, y); y += 12; }
    y += 8;
  };
  para('Methodology', ds.methodology);
  para('About density', 'Density is the projected population divided by the mapped area of each Union Council. It describes the Union Council as a whole and does not represent population concentration within individual settlement boundaries.');
  para('Geography', ds.boundary_source
    ? `Union Council boundaries: ${ds.boundary_source}.`
    : 'No verified Union Council boundary geometry or settlement coordinates are held by TNR; this report contains none.');
  para('Source', attribution(ds));

  // Footer on every page: the statement, the source, the page number.
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    const H = doc.internal.pageSize.getHeight();
    doc.setDrawColor(...gold); doc.setLineWidth(0.6); doc.line(40, H - 46, W - 40, H - 46);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(122, 93, 16);
    doc.text(disclaimer(ds), 40, H - 32);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...muted);
    doc.text(`${ds.title} · ${SITE} · downloaded ${stamp()}`, 40, H - 20);
    doc.text(`Page ${p} of ${pages}`, W - 40, H - 20, { align: 'right' });
  }

  doc.save(`${slug(ds)}.pdf`);
  return doc;
}
