import 'server-only';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { ATLAS_2026 } from '@/lib/population';

/* Server-side reads for the public population page and API.
 *
 * ONLY published datasets ever leave this module. Drafts, submissions under
 * review, rejected and archived datasets are not selectable from here, so a
 * mistake in a page cannot show unreviewed figures to the public.
 *
 * Fields returned are the public ones: no reviewer ids, no review notes, no
 * internal names. A poster URL is returned only when the dataset marks the
 * poster as authorised for publication.
 */

const DS_PUBLIC = 'id, title, reference_year, classification, source_organization, prepared_by, ' +
  'prepared_on, methodology, notes, documents, printed_totals, poster_url, poster_public, ' +
  'boundary_source, is_current, published_at';
const FIG_PUBLIC = 'source_uc_name, union_council_id, boundary_id, population, share_pct, area_km2, ' +
  'density, settlements, sort_order';

export const tableMissing = (e) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /population_(datasets|uc_figures)/.test(e?.message || '');

function publicDataset(d) {
  if (!d) return null;
  const { poster_public, poster_url, ...rest } = d;
  return {
    ...rest,
    documents: Array.isArray(d.documents) ? d.documents.filter(x => x && /^https?:\/\//i.test(x.url || '')) : [],
    poster_url: poster_public ? poster_url || null : null,
  };
}

/** The 2026 atlas from the code, used only until the migration has been run. */
function seedFallback() {
  return {
    source: 'seed',
    dataset: publicDataset({
      id: 'atlas-2026', ...ATLAS_2026, figures: undefined, notes: null, documents: [],
      poster_url: null, poster_public: false, boundary_source: null, is_current: true, published_at: null,
    }),
    figures: ATLAS_2026.figures.map(({ master, ...f }, i) => ({ ...f, uc_name: master, name_local: master === 'UC GUNJI' ? 'گنجی' : null, sort_order: i + 1 })),
    history: [],
  };
}

/**
 * The current published dataset (or a named published one) with its figures,
 * plus the list of every published dataset for the history selector.
 */
export async function getPublishedPopulation(datasetId = null) {
  const sb = supabaseAdmin();
  try {
    let q = sb.from('population_datasets').select(DS_PUBLIC).eq('status', 'published');
    q = datasetId ? q.eq('id', datasetId) : q.eq('is_current', true);
    const { data: ds, error } = await q.maybeSingle();
    if (error) throw error;

    const { data: hist, error: hErr } = await sb.from('population_datasets')
      .select('id, title, reference_year, classification, is_current, published_at')
      .eq('status', 'published').order('reference_year', { ascending: false }).order('published_at', { ascending: false });
    if (hErr) throw hErr;

    if (!ds) {
      // Migration run, nothing published (or an unknown id): say so rather
      // than inventing figures.
      return { source: 'db', dataset: null, figures: [], history: hist || [] };
    }

    const { data: figs, error: fErr } = await sb.from('population_uc_figures')
      .select(FIG_PUBLIC).eq('dataset_id', ds.id).order('sort_order').order('source_uc_name');
    if (fErr) throw fErr;

    // TNR's own name for each Union Council, and its local-language name,
    // from the master list — read, never copied into the figures table.
    const ids = [...new Set((figs || []).map(f => f.union_council_id).filter(Boolean))];
    let names = new Map();
    if (ids.length) {
      let r = await sb.from('membership_union_councils').select('id, name, name_local').in('id', ids);
      if (r.error) r = await sb.from('membership_union_councils').select('id, name').in('id', ids); // before name_local exists
      names = new Map((r.data || []).map(u => [u.id, u]));
    }

    return {
      source: 'db',
      dataset: publicDataset(ds),
      figures: (figs || []).map(f => ({
        ...f,
        uc_name: names.get(f.union_council_id)?.name || null,
        name_local: names.get(f.union_council_id)?.name_local || null,
      })),
      history: hist || [],
    };
  } catch (e) {
    if (tableMissing(e)) return seedFallback();
    throw e;
  }
}
