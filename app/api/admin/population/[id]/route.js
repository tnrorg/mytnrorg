import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { logAudit, clientIp } from '@/lib/audit';
import { uploadDataUrl } from '@/lib/storage';
import { validateDataset, EDITABLE_STATUSES, STATUSES } from '@/lib/population';
import { tableMissing } from '@/lib/populationServer';
import { cleanMeta, cleanAttachments, cleanFigure, isUuid } from '@/lib/populationAdmin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const HINT = 'Administrator: run supabase/migration_population_stats.sql.';

/* One dataset: read it, edit a draft, move it through review.
 *
 *   GET     dataset, figures, review log, and the validation verdict
 *   PATCH   edit a draft or rejected dataset (description + figures);
 *           poster, documents and notes may be changed at any status
 *   POST    { action: submit | withdraw | approve | reject | archive, note }
 *   DELETE  a draft or rejected dataset (never a published one)
 *
 * REVIEW RULE: the admin who submitted a dataset cannot approve it. Figures
 * that will be quoted as Roundu's population get a second pair of eyes. A
 * super admin may approve their own submission, because on a small team the
 * alternative is a dataset nobody can ever publish; the log records it.
 */

async function load(sb, id) {
  const { data: ds, error } = await sb.from('population_datasets').select('*').eq('id', id).maybeSingle();
  if (error) return { error };
  if (!ds) return { ds: null };
  const [{ data: figs }, { data: log }] = await Promise.all([
    sb.from('population_uc_figures').select('*').eq('dataset_id', id).order('sort_order').order('source_uc_name'),
    sb.from('population_dataset_log').select('action, admin_name, note, created_at').eq('dataset_id', id)
      .order('created_at', { ascending: false }).limit(100),
  ]);
  return { ds, figs: figs || [], log: log || [] };
}

const logIt = (sb, id, action, admin, note = null) => sb.from('population_dataset_log').insert({
  dataset_id: id, action, admin_id: admin?.sub || null, admin_name: admin?.username || 'admin', note,
});

export async function GET(req, { params }) {
  const { res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!isUuid(id)) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  const sb = supabaseAdmin();
  const r = await load(sb, id);
  if (r.error) return fail(tableMissing(r.error) ? 'NOT_MIGRATED' : 'LOAD_FAILED', tableMissing(r.error) ? 503 : 500,
    { message: tableMissing(r.error) ? HINT : r.error.message });
  if (!r.ds) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  return ok({ dataset: r.ds, figures: r.figs, log: r.log, check: validateDataset(r.ds, r.figs) });
}

export async function PATCH(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!isUuid(id)) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  const sb = supabaseAdmin();
  const b = await readJson(req);
  const r = await load(sb, id);
  if (r.error || !r.ds) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  const ds = r.ds;
  const editable = EDITABLE_STATUSES.includes(ds.status);

  const patch = cleanAttachments(b);
  // Files picked in the editor arrive as data URLs and are stored by us.
  try {
    if (b.poster_data) patch.poster_url = await uploadDataUrl(b.poster_data, 'documents');
    if (b.document_data) {
      const url = await uploadDataUrl(b.document_data, 'documents');
      if (url) patch.documents = [...(patch.documents ?? ds.documents ?? []),
        { label: String(b.document_label || 'Source document').slice(0, 160), url }].slice(0, 20);
    }
  } catch (e) {
    return fail('UPLOAD_FAILED', 500, { message: e?.message || 'The file could not be uploaded.' });
  }

  const meta = cleanMeta(b);
  const wantsCore = Object.keys(meta).length > 0 || Array.isArray(b.figures);
  if (wantsCore && !editable) {
    return fail('LOCKED', 409, {
      message: ds.status === 'submitted'
        ? 'This dataset is awaiting review. Withdraw it to make changes.'
        : 'Published figures are permanent. Start a new dataset to revise them.',
    });
  }
  if (editable) {
    for (const k of ['title', 'classification', 'source_organization', 'methodology']) {
      if (k in meta && !meta[k]) return fail('MISSING', 400, { message: `${k.replace('_', ' ')} cannot be empty.` });
    }
    if ('reference_year' in meta && !(Number.isInteger(meta.reference_year) && meta.reference_year >= 1900 && meta.reference_year <= 2100)) {
      return fail('BAD_YEAR', 400, { message: 'Reference year must be between 1900 and 2100.' });
    }
    Object.assign(patch, meta);
  }

  if (Object.keys(patch).length) {
    // A rejected dataset that is edited becomes a draft again.
    if (editable && ds.status === 'rejected' && wantsCore) patch.status = 'draft';
    const { error } = await sb.from('population_datasets').update(patch).eq('id', id);
    if (error) return fail('SAVE_FAILED', 400, { message: error.message });
  }

  if (editable && Array.isArray(b.figures)) {
    const { data: ucs } = await sb.from('membership_union_councils').select('id');
    const ucIds = new Set((ucs || []).map(u => u.id));
    const rows = [];
    for (let i = 0; i < Math.min(b.figures.length, 60); i++) {
      const c = cleanFigure(b.figures[i], i, ucIds);
      if (c.error) return fail('BAD_FIGURE', 400, { message: c.error });
      rows.push({ ...c.row, dataset_id: id });
    }
    const seen = new Set();
    for (const x of rows) {
      const k = x.source_uc_name.toLowerCase();
      if (seen.has(k)) return fail('DUPLICATE_UC', 400, { message: `${x.source_uc_name} is listed twice.` });
      seen.add(k);
    }
    // Replace the draft's rows. Old rows are kept until the new ones are in,
    // so a failed insert never leaves a draft empty.
    const oldIds = r.figs.map(f => f.id);
    const tmp = rows.map(x => ({ ...x, source_uc_name: `~${x.source_uc_name}`.slice(0, 120) }));
    const { data: ins, error: iErr } = await sb.from('population_uc_figures').insert(tmp).select('id, source_uc_name');
    if (iErr) return fail('SAVE_FAILED', 400, { message: iErr.message });
    if (oldIds.length) await sb.from('population_uc_figures').delete().in('id', oldIds);
    for (const x of ins || []) {
      await sb.from('population_uc_figures').update({ source_uc_name: x.source_uc_name.slice(1) }).eq('id', x.id);
    }
  }

  await logIt(sb, id, 'edited', admin, Array.isArray(b.figures) ? 'Figures and description saved.' : 'Details saved.');
  const after = await load(sb, id);
  return ok({ dataset: after.ds, figures: after.figs, log: after.log, check: validateDataset(after.ds, after.figs), message: 'Saved.' });
}

export async function POST(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!isUuid(id)) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  const sb = supabaseAdmin();
  const b = await readJson(req);
  const action = String(b.action || '');
  const note = String(b.note || '').trim().slice(0, 1000) || null;
  const r = await load(sb, id);
  if (r.error || !r.ds) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  const ds = r.ds;
  const me = admin.sub || null;
  const who = admin.username || 'admin';

  const need = (statuses) => statuses.includes(ds.status) ? null
    : fail('WRONG_STATUS', 409, { message: `This dataset is ${STATUSES[ds.status]?.label.toLowerCase() || ds.status}; that action does not apply.` });

  let message;
  if (action === 'submit') {
    const bad = need(['draft', 'rejected']); if (bad) return bad;
    const check = validateDataset(ds, r.figs);
    if (!check.ok) return fail('INVALID', 422, { message: 'Fix these before submitting:', errors: check.errors, warnings: check.warnings });
    const { error } = await sb.from('population_datasets').update({
      status: 'submitted', submitted_by: me, submitted_by_name: who, submitted_at: new Date().toISOString(), review_note: null,
    }).eq('id', id);
    if (error) return fail('FAILED', 400, { message: error.message });
    await logIt(sb, id, 'submitted', admin, note);
    message = 'Submitted for review. Another administrator must approve it before it is published.';
  } else if (action === 'withdraw') {
    const bad = need(['submitted']); if (bad) return bad;
    if (ds.submitted_by && ds.submitted_by !== me && !isSuperAdmin(admin)) {
      return fail('FORBIDDEN', 403, { message: 'Only the administrator who submitted it can withdraw it.' });
    }
    const { error } = await sb.from('population_datasets').update({ status: 'draft' }).eq('id', id);
    if (error) return fail('FAILED', 400, { message: error.message });
    await logIt(sb, id, 'withdrawn', admin, note);
    message = 'Withdrawn. It is a draft again.';
  } else if (action === 'approve') {
    const bad = need(['submitted']); if (bad) return bad;
    if (ds.submitted_by && me && ds.submitted_by === me && !isSuperAdmin(admin)) {
      return fail('SAME_REVIEWER', 403, { message: 'You submitted this dataset, so another administrator must approve it.' });
    }
    const check = validateDataset(ds, r.figs);
    if (!check.ok) return fail('INVALID', 422, { message: 'This dataset no longer passes the checks:', errors: check.errors });
    const { error } = await sb.rpc('population_publish', { p_id: id, p_admin: me, p_admin_name: who, p_note: note });
    if (error) return fail('FAILED', 400, { message: error.message });
    message = 'Approved and published. It is now the current population dataset; the previous one remains in the history.';
  } else if (action === 'reject') {
    const bad = need(['submitted']); if (bad) return bad;
    if (!note) return fail('NOTE_REQUIRED', 400, { message: 'Say why it is being rejected, so it can be corrected.' });
    const { error } = await sb.from('population_datasets').update({
      status: 'rejected', review_note: note, reviewed_by: me, reviewed_by_name: who, reviewed_at: new Date().toISOString(),
    }).eq('id', id);
    if (error) return fail('FAILED', 400, { message: error.message });
    await logIt(sb, id, 'rejected', admin, note);
    message = 'Rejected and returned with your note.';
  } else if (action === 'archive') {
    const bad = need(['published']); if (bad) return bad;
    if (ds.is_current) return fail('IS_CURRENT', 409, { message: 'This is the current dataset. Publish a replacement first; then this one can be archived.' });
    const { error } = await sb.from('population_datasets').update({ status: 'archived' }).eq('id', id);
    if (error) return fail('FAILED', 400, { message: error.message });
    await logIt(sb, id, 'archived', admin, note);
    message = 'Archived. It is no longer listed in the public history; its figures are kept.';
  } else {
    return fail('BAD_ACTION', 400, { message: 'Unknown action.' });
  }

  await logAudit({ action: `POPULATION_${action.toUpperCase()}`, actor: who,
    details: `${ds.title} (${ds.reference_year})${note ? ` — ${note}` : ''}`.slice(0, 200), ip: clientIp(req) });
  const after = await load(sb, id);
  return ok({ dataset: after.ds, figures: after.figs, log: after.log, check: validateDataset(after.ds, after.figs), message });
}

export async function DELETE(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!isUuid(id)) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  const sb = supabaseAdmin();
  const { data: ds } = await sb.from('population_datasets').select('id, title, reference_year, status').eq('id', id).maybeSingle();
  if (!ds) return fail('NOT_FOUND', 404, { message: 'Dataset not found.' });
  if (!EDITABLE_STATUSES.includes(ds.status)) {
    return fail('LOCKED', 409, { message: 'Only drafts and rejected datasets can be deleted. Published figures are kept permanently.' });
  }
  const { error } = await sb.from('population_datasets').delete().eq('id', id);
  if (error) return fail('FAILED', 400, { message: error.message });
  await logAudit({ action: 'POPULATION_DRAFT_DELETED', actor: admin.username || 'admin',
    details: `${ds.title} (${ds.reference_year})`.slice(0, 200), ip: clientIp(req) });
  return ok({ message: 'Draft deleted.' });
}
