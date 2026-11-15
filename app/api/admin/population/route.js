import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { logAudit, clientIp } from '@/lib/audit';
import { derive } from '@/lib/population';
import { tableMissing } from '@/lib/populationServer';
import { cleanMeta, cleanAttachments, cleanFigure, isUuid } from '@/lib/populationAdmin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const HINT = 'Administrator: run supabase/migration_population_stats.sql.';

/* Population Management — the dataset list, and creating a new draft.
 *
 * Under the `content` area (lib/adminScopes.js): publishing figures to the
 * public statistics pages is a website-content decision, as Projects
 * statistics already are. Nothing here is personal data.
 *
 * A new dataset is ALWAYS a new row. Nothing in this route, or in [id], can
 * change the figures of a published dataset — the database refuses it as
 * well (migration_population_stats.sql, population_figures_lock).
 */

export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();

  const { data: sets, error } = await sb.from('population_datasets')
    .select('id, title, reference_year, classification, status, is_current, source_organization, ' +
      'created_by_name, submitted_by_name, submitted_at, reviewed_by_name, reviewed_at, published_at, created_at, updated_at')
    .order('created_at', { ascending: false });
  if (error) {
    if (tableMissing(error)) return fail('NOT_MIGRATED', 503, { message: HINT });
    return fail('LOAD_FAILED', 500, { message: error.message });
  }

  const ids = (sets || []).map(s => s.id);
  const { data: figs } = ids.length
    ? await sb.from('population_uc_figures').select('dataset_id, population, area_km2, settlements').in('dataset_id', ids)
    : { data: [] };
  const by = new Map();
  for (const f of figs || []) { if (!by.has(f.dataset_id)) by.set(f.dataset_id, []); by.get(f.dataset_id).push(f); }

  let ucs = await sb.from('membership_union_councils').select('id, name, name_local, active').order('sort_order').order('name');
  if (ucs.error) ucs = await sb.from('membership_union_councils').select('id, name, active').order('sort_order').order('name');

  return ok({
    datasets: (sets || []).map(s => ({ ...s, totals: derive(by.get(s.id) || []).totals })),
    unionCouncils: (ucs.data || []).filter(u => u.name !== 'Unassigned'),
  });
}

/* POST { ...meta, figures: [...] }      → new draft from what was entered
   POST { copy_from: <dataset id>, ...meta } → new draft starting from another
                                              dataset's figures (never edits it) */
export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const b = await readJson(req);

  const meta = { ...cleanMeta(b), ...cleanAttachments(b) };
  let source = null;
  if (b.copy_from) {
    if (!isUuid(b.copy_from)) return fail('BAD_SOURCE', 400, { message: 'Unknown dataset to copy from.' });
    const { data } = await sb.from('population_datasets').select('*').eq('id', b.copy_from).maybeSingle();
    if (!data) return fail('BAD_SOURCE', 404, { message: 'The dataset to copy from was not found.' });
    source = data;
  }

  const row = {
    title: meta.title || (source ? `${source.title} — revision` : null),
    reference_year: Number.isInteger(meta.reference_year) ? meta.reference_year : source?.reference_year,
    classification: meta.classification || source?.classification || null,
    source_organization: meta.source_organization || source?.source_organization || null,
    prepared_by: meta.prepared_by ?? source?.prepared_by ?? null,
    prepared_on: meta.prepared_on ?? source?.prepared_on ?? null,
    methodology: meta.methodology || source?.methodology || null,
    notes: meta.notes ?? null,
    printed_totals: meta.printed_totals ?? source?.printed_totals ?? {},
    documents: meta.documents ?? source?.documents ?? [],
    poster_url: meta.poster_url ?? null,
    poster_public: meta.poster_public ?? false,
    status: 'draft',
    created_by: admin.sub || null,
    created_by_name: admin.username || 'admin',
  };
  const missing = [];
  if (!row.title) missing.push('a title');
  if (!Number.isInteger(row.reference_year)) missing.push('a reference year');
  if (!row.classification) missing.push('a classification');
  if (!row.source_organization) missing.push('the source organisation');
  if (!row.methodology) missing.push('the methodology');
  if (missing.length) return fail('MISSING', 400, { message: `Please give ${missing.join(', ')}.` });

  // Figures: entered, or copied from the source dataset.
  let input = Array.isArray(b.figures) ? b.figures : null;
  if (!input && source) {
    const { data } = await sb.from('population_uc_figures').select('*').eq('dataset_id', source.id).order('sort_order');
    input = data || [];
  }
  input = (input || []).slice(0, 60);
  const { data: ucs } = await sb.from('membership_union_councils').select('id');
  const ucIds = new Set((ucs || []).map(u => u.id));
  const rows = [];
  for (let i = 0; i < input.length; i++) {
    const c = cleanFigure(input[i], i, ucIds);
    if (c.error) return fail('BAD_FIGURE', 400, { message: c.error });
    rows.push(c.row);
  }
  const names = new Set();
  for (const r of rows) {
    const k = r.source_uc_name.toLowerCase();
    if (names.has(k)) return fail('DUPLICATE_UC', 400, { message: `${r.source_uc_name} is listed twice.` });
    names.add(k);
  }

  const { data: ds, error } = await sb.from('population_datasets').insert(row).select('id').single();
  if (error) {
    if (tableMissing(error)) return fail('NOT_MIGRATED', 503, { message: HINT });
    return fail('CREATE_FAILED', 400, { message: error.message });
  }
  if (rows.length) {
    const { error: fErr } = await sb.from('population_uc_figures').insert(rows.map(r => ({ ...r, dataset_id: ds.id })));
    if (fErr) {
      await sb.from('population_datasets').delete().eq('id', ds.id);
      return fail('CREATE_FAILED', 400, { message: fErr.message });
    }
  }
  await sb.from('population_dataset_log').insert({
    dataset_id: ds.id, action: 'created', admin_id: admin.sub || null, admin_name: admin.username || 'admin',
    note: source ? `Started from “${source.title}”.` : null,
  });
  await logAudit({ action: 'POPULATION_DRAFT_CREATED', actor: admin.username || 'admin',
    details: `${row.title} (${row.reference_year})`.slice(0, 200), ip: clientIp(req) });

  return ok({ id: ds.id, message: 'Draft created. Nothing is public until it is reviewed and published.' });
}
