import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { PURPOSES } from '@/lib/endorsements';
import { audit, HINT, tableMissing } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Letter templates, versioned.
 *   GET   every version of every purpose (any Documents admin)
 *   POST  { purpose, title, subject, body, notes } → a NEW version, made the
 *         active one; the previous version stays, unchanged, for the letters
 *         that used it. Super admin only. */
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const { data, error } = await supabaseAdmin().from('endorsement_templates').select('*')
    .order('purpose').order('version', { ascending: false });
  if (error) return fail(tableMissing(error) ? 'NOT_MIGRATED' : 'LOAD_FAILED', tableMissing(error) ? 503 : 500, { message: tableMissing(error) ? HINT : error.message });
  return ok({ templates: data || [] });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  if (!isSuperAdmin(admin)) return fail('FORBIDDEN', 403, { message: 'Only a super admin can change letter templates.' });
  const b = await readJson(req);
  if (!PURPOSES[b.purpose]) return fail('BAD_PURPOSE', 400, { message: 'Unknown purpose.' });
  const title = String(b.title || '').trim().slice(0, 80);
  const subject = String(b.subject || '').trim().slice(0, 300);
  const body = String(b.body || '').replace(/\r\n/g, '\n').trim().slice(0, 6000);
  if (!title || !subject || !body) return fail('MISSING', 400, { message: 'Title, subject and body are all required.' });
  if (/\[[^\]\n]{2,}\]/.test(subject + body)) return fail('PLACEHOLDER', 400, { message: 'Use {{tokens}}, not [bracketed placeholders], so letters cannot be issued with blanks.' });
  const sb = supabaseAdmin();
  const { data: cur } = await sb.from('endorsement_templates').select('id, version').eq('purpose', b.purpose).order('version', { ascending: false }).limit(1);
  const version = (cur?.[0]?.version || 0) + 1;
  await sb.from('endorsement_templates').update({ active: false }).eq('purpose', b.purpose).eq('active', true);
  const { data, error } = await sb.from('endorsement_templates').insert({
    purpose: b.purpose, version, title, subject, body, active: true,
    notes: String(b.notes || '').trim().slice(0, 500) || null, created_by_name: admin.username || 'admin',
  }).select('*').single();
  if (error) {
    if (cur?.[0]) await sb.from('endorsement_templates').update({ active: true }).eq('id', cur[0].id);
    return fail('SAVE_FAILED', 400, { message: error.message });
  }
  await audit(sb, null, 'template_version', admin, { meta: { purpose: b.purpose, version } });
  return ok({ template: data, message: `Saved as version ${version}. New drafts use it; existing letters keep the version they were written with.` });
}
