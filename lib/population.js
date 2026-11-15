/* Roundu population statistics — shared vocabulary, derivation and checks.
 *
 * Client-safe: no database access here. The public page, the reports, the
 * admin editor and the API all use the same functions, so a total on the
 * page, in the PDF and in the admin preview cannot disagree.
 *
 * WHAT THESE FIGURES ARE
 * The first dataset is the TNR Roundu GIS Atlas 2026, prepared by
 * Dr. Shahid Ali. Its figures are 2026 PROJECTIONS based on historical census
 * data — not a new count. Every public surface says so, and nothing here (or
 * in the metadata and structured data built from it) may call them a census.
 */

export const CLASSIFICATIONS = {
  projection: { label: 'Projection', long: 'Projected population', badge: 'Projected' },
  census:     { label: 'Census',     long: 'Census count',         badge: 'Census' },
  survey:     { label: 'Survey',     long: 'Survey estimate',      badge: 'Survey' },
};
export const CLASSIFICATION_KEYS = Object.keys(CLASSIFICATIONS);

/* Review workflow.
 *   draft      being prepared; editable
 *   submitted  waiting for a second admin; read-only to its author
 *   published  live (or historical); figures can never change again
 *   rejected   returned with a note; can be reopened as a draft
 *   archived   withdrawn from the public history; kept for the record
 */
export const STATUSES = {
  draft:     { label: 'Draft',          tone: 'gray' },
  submitted: { label: 'Awaiting review', tone: 'amber' },
  published: { label: 'Published',      tone: 'green' },
  rejected:  { label: 'Rejected',       tone: 'red' },
  archived:  { label: 'Archived',       tone: 'gray' },
};
export const EDITABLE_STATUSES = ['draft', 'rejected'];

/* The TNR Roundu GIS Atlas 2026, transcribed from the poster.
 *
 * This is the SEED the migration writes into the database, and the fallback
 * the page uses only if that migration has not been run yet. It is the source
 * document's own figures — share and density included, exactly as printed —
 * so the page can show what the atlas says, and the checks below can confirm
 * the arithmetic independently. `master` is the spelling of the Union Council
 * in TNR's own Areas list, used to link each row to it without creating a
 * second set of Union Council records. */
export const ATLAS_2026 = {
  title: 'TNR Roundu GIS Atlas 2026',
  reference_year: 2026,
  classification: 'projection',
  source_organization: 'Tehreek-e-Nojawanan Roundu (TNR)',
  prepared_by: 'Dr. Shahid Ali',
  prepared_on: '2026-11-01',
  methodology:
    'Population figures are projected for 2026 (about 87,500) based on historical census data, ' +
    'scaled proportionally from the Union Council figures on the Sub-Division Roundu Union Councils map. ' +
    'They are projections, not a new count. Area is the total mapped area of each Union Council in km². ' +
    'Density is projected population per km² of total UC area, most of which is rock and ice; measured against ' +
    'settled and irrigated land only, densities would be far higher. Settlements are the 40 points pinned in ' +
    'Google Earth. UC boundaries were digitised from the Sub-Division Roundu Union Councils map (approximate); ' +
    'coordinate system GCS WGS 1984 (EPSG:4326).',
  figures: [
    { source_uc_name: 'Stak',              master: 'UC STAK',             population: 13440, share_pct: 15.4, area_km2: 537, density: 25,  settlements: 4 },
    { source_uc_name: 'Thowar',            master: 'UC THOWAR',           population: 13310, share_pct: 15.2, area_km2: 253, density: 53,  settlements: 6 },
    { source_uc_name: 'Gunji',             master: 'UC GUNJI',            population: 12330, share_pct: 14.1, area_km2: 192, density: 64,  settlements: 3 },
    { source_uc_name: 'Tormik',            master: 'UC TORMIK',           population: 10010, share_pct: 11.4, area_km2: 165, density: 61,  settlements: 5 },
    { source_uc_name: 'Talu',              master: 'UC TALU',             population: 9260,  share_pct: 10.6, area_km2: 132, density: 70,  settlements: 3 },
    { source_uc_name: 'Harpo/Thorsay',     master: 'UC HARPO/THORSAY',    population: 7500,  share_pct: 8.6,  area_km2: 74,  density: 102, settlements: 2 },
    { source_uc_name: 'Bilamik',           master: 'UC BILAMIK',          population: 7280,  share_pct: 8.3,  area_km2: 46,  density: 159, settlements: 1 },
    { source_uc_name: 'Baghardu/Baghicha', master: 'UC BAGORDO/BAGHICA',  population: 7240,  share_pct: 8.3,  area_km2: 195, density: 37,  settlements: 8 },
    { source_uc_name: 'Mendi',             master: 'UC MENDI',            population: 7130,  share_pct: 8.1,  area_km2: 261, density: 27,  settlements: 8 },
  ],
  // The totals printed on the atlas, kept so the checks can compare against
  // the document rather than only against our own sums.
  printed_totals: { population: 87500, area_km2: 1855, density: 47, settlements: 40 },
};

/* ── Numbers ─────────────────────────────────────────────────────────────── */

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
export const fmtInt = (n) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : Math.round(Number(n)).toLocaleString('en-US'));
export const fmt1 = (n) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : Number(n).toFixed(1));

/**
 * Totals and per-UC derived values for one dataset.
 *
 * Share and density are computed here from population and area. Where the
 * source printed its own figure (`share_pct`, `density`), that is what the
 * page displays — it is what the document says — and the computed value is
 * kept beside it so the checks can confirm the two agree.
 */
export function derive(figures = []) {
  const rows = figures.map((f) => ({
    ...f,
    population: num(f.population),
    area_km2: num(f.area_km2),
    settlements: num(f.settlements),
    share_pct: num(f.share_pct),
    density: num(f.density),
  }));
  const total = rows.reduce((s, r) => s + (r.population || 0), 0);
  const allArea = rows.every((r) => r.area_km2 > 0);
  const area = allArea ? rows.reduce((s, r) => s + r.area_km2, 0) : null;
  const allSettlements = rows.every((r) => r.settlements !== null && r.settlements !== undefined);
  const settlements = allSettlements ? rows.reduce((s, r) => s + r.settlements, 0) : null;

  const out = rows.map((r) => {
    const shareCalc = total ? (r.population / total) * 100 : null;
    const densityCalc = r.area_km2 > 0 ? r.population / r.area_km2 : null;
    return {
      ...r,
      share_calc: shareCalc,
      density_calc: densityCalc,
      share: r.share_pct ?? (shareCalc === null ? null : Math.round(shareCalc * 10) / 10),
      density_shown: r.density ?? (densityCalc === null ? null : Math.round(densityCalc)),
    };
  });
  return {
    rows: out,
    totals: {
      population: total,
      area_km2: area,
      settlements,
      density: area ? total / area : null,
      ucs: rows.length,
    },
  };
}

/**
 * Checks a dataset before it can be submitted or published.
 *
 * ERRORS block publication: missing or impossible values, duplicate Union
 * Councils, a printed total that the rows do not add up to.
 * WARNINGS are shown to the reviewer but do not block: a printed share or
 * density that differs from the arithmetic by more than rounding, a row not
 * linked to a TNR Union Council.
 */
export function validateDataset(meta = {}, figures = []) {
  const errors = [];
  const warnings = [];

  const year = Number(meta.reference_year);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) errors.push('Reference year must be a year between 1900 and 2100.');
  if (!CLASSIFICATION_KEYS.includes(meta.classification)) errors.push('Choose whether the figures are a projection, a census or a survey.');
  if (!String(meta.title || '').trim()) errors.push('Give the dataset a title.');
  if (!String(meta.source_organization || '').trim()) errors.push('Record the source organisation.');
  if (!String(meta.methodology || '').trim()) errors.push('Describe the methodology — how the figures were produced.');
  if (!figures.length) errors.push('Add at least one Union Council.');

  const seen = new Set();
  figures.forEach((f, i) => {
    const name = String(f.source_uc_name || '').trim();
    const at = name || `Row ${i + 1}`;
    if (!name) errors.push(`Row ${i + 1}: Union Council name is missing.`);
    const key = name.toLowerCase();
    if (name && seen.has(key)) errors.push(`${at}: listed twice.`);
    seen.add(key);
    const p = num(f.population);
    if (!Number.isInteger(p) || p < 0) errors.push(`${at}: population must be a whole number, 0 or more.`);
    const a = num(f.area_km2);
    if (a !== null && !(a > 0)) errors.push(`${at}: area must be greater than 0 km².`);
    const s = num(f.settlements);
    if (s !== null && (!Number.isInteger(s) || s < 0)) errors.push(`${at}: settlements must be a whole number, 0 or more.`);
    const sh = num(f.share_pct);
    if (sh !== null && (sh < 0 || sh > 100)) errors.push(`${at}: share must be between 0 and 100%.`);
    const d = num(f.density);
    if (d !== null && d < 0) errors.push(`${at}: density cannot be negative.`);
    if (!f.union_council_id) warnings.push(`${at}: not linked to a TNR Union Council record.`);
  });

  const { rows, totals } = derive(figures);
  // Printed share and density against the arithmetic. Shares are printed to
  // one decimal (±0.05 is rounding); densities to whole people per km², and
  // the atlas computed them from unrounded inputs, so allow ±1.5 or 2%.
  for (const r of rows) {
    if (r.share_pct !== null && r.share_calc !== null && Math.abs(r.share_pct - r.share_calc) > 0.06) {
      warnings.push(`${r.source_uc_name}: printed share ${r.share_pct}% differs from ${fmt1(r.share_calc)}% calculated.`);
    }
    if (r.density !== null && r.density_calc !== null) {
      const tol = Math.max(1.5, r.density * 0.02);
      if (Math.abs(r.density - r.density_calc) > tol) {
        warnings.push(`${r.source_uc_name}: printed density ${r.density}/km² differs from ${fmt1(r.density_calc)}/km² calculated.`);
      }
    }
  }
  const pt = meta.printed_totals || {};
  if (num(pt.population) !== null && num(pt.population) !== totals.population) {
    errors.push(`Union Council populations add up to ${fmtInt(totals.population)}, but the source total is ${fmtInt(pt.population)}.`);
  }
  if (num(pt.area_km2) !== null && totals.area_km2 !== null && Math.abs(num(pt.area_km2) - totals.area_km2) > 0.5) {
    errors.push(`Union Council areas add up to ${fmtInt(totals.area_km2)} km², but the source total is ${fmtInt(pt.area_km2)} km².`);
  }
  if (num(pt.settlements) !== null && totals.settlements !== null && num(pt.settlements) !== totals.settlements) {
    errors.push(`Settlements add up to ${totals.settlements}, but the source total is ${pt.settlements}.`);
  }
  const shareSum = rows.reduce((s, r) => s + (r.share_pct ?? 0), 0);
  if (rows.every((r) => r.share_pct !== null) && rows.length && Math.abs(shareSum - 100) > 0.5) {
    warnings.push(`Printed shares add up to ${fmt1(shareSum)}%, not 100%.`);
  }

  return { errors, warnings, totals, ok: errors.length === 0 };
}

/* ── Wording ─────────────────────────────────────────────────────────────── */

/** "2026 Projected Population" / "2017 Census Count" … */
export function figureLabel(ds) {
  const c = CLASSIFICATIONS[ds?.classification] || CLASSIFICATIONS.projection;
  return `${ds?.reference_year || ''} ${c.long.replace(/^./, (x) => x.toUpperCase())}`.trim();
}

/** The line every report and the page carry. Required by the brief for
 *  projections; a census dataset says what it is instead. */
export function disclaimer(ds) {
  if ((ds?.classification || 'projection') === 'projection') {
    return `${ds?.reference_year || 2026} Projected Population — Not an Official Census Count.`;
  }
  if (ds?.classification === 'survey') return `${ds.reference_year} Survey Estimate — Not an Official Census Count.`;
  return `${ds.reference_year} Census Count.`;
}

/** "Source: TNR Roundu GIS Atlas 2026, prepared by Dr. Shahid Ali for …, November 2026." */
export function attribution(ds) {
  if (!ds) return '';
  const when = ds.prepared_on ? new Date(ds.prepared_on + (String(ds.prepared_on).length === 10 ? 'T00:00:00Z' : ''))
    .toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
  const by = ds.prepared_by ? `, prepared by ${ds.prepared_by}` : '';
  const org = ds.source_organization ? ` for ${ds.source_organization}` : '';
  return `Source: ${ds.title}${by}${org}${when ? `, ${when}` : ''}.`;
}

/* ── Density classes ─────────────────────────────────────────────────────── */

/* The class breaks and colours of the atlas's own density legend
   (0 · 20 · 40 · 80 · 120 · 200 people per km², pale sand to deep brown), so
   a class on this page means exactly what the same shade means on the map. */
export const DENSITY_CLASSES = [
  { max: 20,       label: '0 – 20',    color: '#F2E8D3' },
  { max: 40,       label: '20 – 40',   color: '#E3C68E' },
  { max: 80,       label: '40 – 80',   color: '#D09A5B' },
  { max: 120,      label: '80 – 120',  color: '#A8623B' },
  { max: Infinity, label: '120 – 200', color: '#6E3524' },
];
export const densityClass = (d) => DENSITY_CLASSES.find((c) => (d ?? 0) < c.max) || DENSITY_CLASSES.at(-1);

/* ── One colour per Union Council ────────────────────────────────────────
 *
 * Every chart, the map key, the table and the detail panel draw a Union
 * Council in the same colour, so a reader who has learnt "Bilamik is plum"
 * in one chart finds it at once in the next. Keyed by the Union Council, not
 * by its rank, so a new dataset that reorders them does not repaint them.
 *
 * Nine clearly separate hues, all dark enough to carry a white outline and
 * to read as a bar against white, none of them TNR's brand gold (which marks
 * a selection) and none so close to its neighbour that two adjacent bars or
 * donut slices blur together. */
export const UC_COLORS = {
  stak:            '#1F6F8B', // deep teal
  thowar:          '#2E8B57', // green
  gunji:           '#D07A2D', // amber-orange
  tormik:          '#6C4AA0', // violet
  talu:            '#C2414B', // crimson
  'harpo/thorsay': '#3E7CC4', // azure
  bilamik:         '#8E2F6E', // plum
  'baghardu/baghicha': '#7A8F2A', // olive
  mendi:           '#8A5A34', // walnut
};
// Other spellings of the same councils (TNR's Areas list, older sources).
const UC_ALIASES = { 'bagordo/baghica': 'baghardu/baghicha', 'baghardu': 'baghardu/baghicha', 'harpo': 'harpo/thorsay', 'thorsay': 'harpo/thorsay', 'ganji': 'gunji' };
const SPARE = ['#2F4B7C', '#B5651D', '#4B8B3B', '#A0527E', '#5F6B73', '#C0392B', '#00897B', '#6D4C41'];
const ucKey = (s) => String(s || '').replace(/^UC\s+/i, '').trim().toLowerCase().replace(/\s*\/\s*/g, '/');

/** The colour of a Union Council row. Falls back to a spare palette for a
 *  council the table above does not know, by position, never a repeat of
 *  the nine above. */
export function ucColor(r, i = 0) {
  for (const n of [r?.source_uc_name, r?.uc_name]) {
    const k = ucKey(n);
    if (UC_COLORS[k]) return UC_COLORS[k];
    if (UC_ALIASES[k]) return UC_COLORS[UC_ALIASES[k]];
  }
  return SPARE[i % SPARE.length];
}

/** Display name for a UC: the source spelling, with TNR's Urdu name if one is held. */
export const ucDisplay = (r) => r?.source_uc_name || r?.uc_name || '';

/** Link to TNR's existing Union Council information (the site search's region view). */
export const ucInfoHref = (r) => `/search?q=${encodeURIComponent(r?.uc_name || r?.source_uc_name || '')}&tab=region`;
