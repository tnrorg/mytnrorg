import 'server-only';
import { CLASSIFICATION_KEYS } from '@/lib/population';

/* Input cleaning for the admin population routes. Everything an admin sends
 * passes through here before it reaches the database: unknown keys are
 * dropped, strings are trimmed and capped, numbers are parsed strictly, and
 * links must be http(s). Validation of the figures themselves (sums, ranges,
 * printed totals) is lib/population.js → validateDataset, shared with the
 * editor so the admin sees the same verdict the server applies. */

const str = (v, max = 500) => {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : null;
};
const longStr = (v, max = 5000) => {
  const s = String(v ?? '').replace(/\r\n/g, '\n').trim();
  return s ? s.slice(0, max) : null;
};
const numOrNull = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const isUrl = (u) => /^https:\/\/[^\s]+$/i.test(String(u || '')) || /^http:\/\/[^\s]+$/i.test(String(u || ''));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v) => UUID.test(String(v || ''));

/** Dataset description fields an admin may set. */
export function cleanMeta(b = {}) {
  const out = {};
  if ('title' in b) out.title = str(b.title, 200);
  if ('reference_year' in b) out.reference_year = Number.parseInt(b.reference_year, 10);
  if ('classification' in b) out.classification = CLASSIFICATION_KEYS.includes(b.classification) ? b.classification : null;
  if ('source_organization' in b) out.source_organization = str(b.source_organization, 200);
  if ('prepared_by' in b) out.prepared_by = str(b.prepared_by, 200);
  if ('prepared_on' in b) out.prepared_on = /^\d{4}-\d{2}-\d{2}$/.test(String(b.prepared_on || '')) ? b.prepared_on : null;
  if ('methodology' in b) out.methodology = longStr(b.methodology, 5000);
  if ('notes' in b) out.notes = longStr(b.notes, 3000);
  if ('boundary_source' in b) out.boundary_source = str(b.boundary_source, 300);
  if ('printed_totals' in b) {
    const pt = b.printed_totals || {};
    const t = {};
    for (const k of ['population', 'area_km2', 'density', 'settlements']) {
      const n = numOrNull(pt[k]);
      if (n !== null && Number.isFinite(n) && n >= 0) t[k] = n;
    }
    out.printed_totals = t;
  }
  return out;
}

/** Fields that may change at any status, including after publication:
 *  the poster, its publication permission, supporting documents and notes. */
export function cleanAttachments(b = {}) {
  const out = {};
  if ('documents' in b) {
    out.documents = (Array.isArray(b.documents) ? b.documents : [])
      .map(d => ({ label: str(d?.label, 160) || 'Source document', url: String(d?.url || '').trim().slice(0, 1000) }))
      .filter(d => isUrl(d.url))
      .slice(0, 20);
  }
  if ('poster_url' in b) out.poster_url = isUrl(b.poster_url) ? String(b.poster_url).trim().slice(0, 1000) : null;
  if ('poster_public' in b) out.poster_public = b.poster_public === true;
  return out;
}

/** One figure row. Returns { row } or { error }. Numbers are parsed, not coerced. */
export function cleanFigure(f = {}, i = 0, ucIds = new Set()) {
  const name = str(f.source_uc_name, 119);
  const at = name || `Row ${i + 1}`;
  if (!name) return { error: `Row ${i + 1}: Union Council name is missing.` };
  const pop = numOrNull(f.population);
  if (pop === null || !Number.isInteger(pop) || pop < 0) return { error: `${at}: population must be a whole number, 0 or more.` };
  const area = numOrNull(f.area_km2);
  if (Number.isNaN(area) || (area !== null && !(area > 0))) return { error: `${at}: area must be a number greater than 0.` };
  const share = numOrNull(f.share_pct);
  if (Number.isNaN(share) || (share !== null && (share < 0 || share > 100))) return { error: `${at}: share must be between 0 and 100.` };
  const dens = numOrNull(f.density);
  if (Number.isNaN(dens) || (dens !== null && dens < 0)) return { error: `${at}: density cannot be negative.` };
  const sett = numOrNull(f.settlements);
  if (Number.isNaN(sett) || (sett !== null && (!Number.isInteger(sett) || sett < 0))) return { error: `${at}: settlements must be a whole number.` };
  const uc = isUuid(f.union_council_id) && ucIds.has(f.union_council_id) ? f.union_council_id : null;
  return {
    row: {
      source_uc_name: name,
      union_council_id: uc,
      boundary_id: str(f.boundary_id, 120),
      population: pop,
      share_pct: share,
      area_km2: area,
      density: dens,
      settlements: sett,
      sort_order: i + 1,
    },
  };
}
