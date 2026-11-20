import { ok, fail, readJson } from '@/lib/api';
import { notifyMember } from '@/lib/notify';
import { requireUcCoordinator, namesOf, ucOverview, loadTasks } from '@/lib/ucOfficeServer';
import { cleanReport, periodLabel } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Monthly reports in the coordinator's council.
 *   GET ?draft=YYYY-MM   figures for that month, to start the UC report from.
 *   GET                  village reports to review + the council's UC reports.
 *   POST                 submit (or resubmit after return) the UC report.
 *   PATCH                accept / return a village report. */
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const g = await requireUcCoordinator(req, p.get('uc')); if (g.res) return g.res;
  const { sb, office } = g;
  const ucId = office.union_council_id;
  const draft = p.get('draft');
  if (draft && /^\d{4}-\d{2}$/.test(draft)) {
    const ov = await ucOverview(sb, { id: ucId, name: office.name });
    const tasks = (await loadTasks(sb, { ucId })).filter(t => String(t.completed_at || '').startsWith(draft));
    const { data: vr } = await sb.from('uc_reports').select('village_id, status').eq('union_council_id', ucId).eq('kind', 'village').eq('period', draft);
    const lines = ov.villages.map(v => `- ${v.name}: ${v.approved_members} approved members${v.vfp ? `, VFP ${v.vfp.full_name}` : ', no VFP'}${(vr || []).some(r => r.village_id === v.id) ? ', report submitted' : ''}`);
    return ok({ draft: {
      summary: `${ov.kpis.approved_members} approved members in ${ov.kpis.villages} villages; ${ov.kpis.new_registrations_30d} approved in the last 30 days; ${ov.kpis.pending_applications} applications pending.`,
      villages: lines.join('\n'),
      tasks: tasks.length ? tasks.map(t => `- ${t.title}`).join('\n') : '',
      issues: `${ov.kpis.open_issues} open community issues.`,
    } });
  }
  const { data } = await sb.from('uc_reports').select('*').eq('union_council_id', ucId).order('period', { ascending: false }).limit(200);
  const people = await namesOf(sb, (data || []).map(r => r.author_id));
  const { data: vs } = await sb.from('membership_villages').select('id, name').eq('union_council_id', ucId);
  const vName = Object.fromEntries((vs || []).map(v => [v.id, v.name]));
  return ok({ reports: (data || []).map(r => ({ ...r, village: vName[r.village_id] || null, author: people[r.author_id]?.full_name || '—' })) });
}

export async function POST(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { sb, office, member } = g;
  const { row, errors } = cleanReport('uc', b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const { data: ex } = await sb.from('uc_reports').select('id, status').eq('kind', 'uc').eq('union_council_id', office.union_council_id).eq('period', row.period).maybeSingle();
  if (ex && ex.status !== 'returned') return fail('EXISTS', 409, { message: `The UC report for ${periodLabel(row.period)} has already been submitted.` });
  const rec = { ...row, author_id: member.id, status: 'submitted', submitted_at: new Date().toISOString(), review_note: null, reviewed_by: null, reviewed_at: null };
  const { error } = ex
    ? await sb.from('uc_reports').update(rec).eq('id', ex.id)
    : await sb.from('uc_reports').insert({ ...rec, kind: 'uc', union_council_id: office.union_council_id });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not submit the report.' });
  return ok({ message: 'UC report submitted to the TNR administration.' });
}

export async function PATCH(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { data: r } = await g.sb.from('uc_reports').select('*').eq('id', b.id || '').eq('union_council_id', g.office.union_council_id).maybeSingle();
  if (!r) return fail('NOT_FOUND', 404, { message: 'Report not found.' });
  if (r.kind !== 'village') return fail('FORBIDDEN', 403, { message: 'UC reports are reviewed by the TNR administration.' });
  if (r.status !== 'submitted') return fail('INVALID', 409, { message: 'This report has already been reviewed.' });
  if (!['accept', 'return'].includes(b.action)) return fail('INVALID', 400, { message: 'Accept or return the report.' });
  const note = String(b.note || '').trim().slice(0, 1000);
  if (b.action === 'return' && !note) return fail('INVALID', 400, { message: 'Say what needs to change.' });
  await g.sb.from('uc_reports').update({ status: b.action === 'accept' ? 'accepted' : 'returned', review_note: note || null,
    reviewed_by: g.member.full_name, reviewed_at: new Date().toISOString() }).eq('id', r.id).eq('status', 'submitted');
  await notifyMember({ memberId: r.author_id, actorId: g.member.id, category: 'uc_office',
    title: `Village report for ${periodLabel(r.period)} ${b.action === 'accept' ? 'accepted' : 'returned for changes'}`, body: note || null, link: '/member/village-office?tab=reports' });
  return ok({ message: b.action === 'accept' ? 'Report accepted.' : 'Report returned to the VFP.' });
}
