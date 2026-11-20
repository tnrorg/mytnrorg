import { ok, fail, readJson } from '@/lib/api';
import { notifyMember } from '@/lib/notify';
import { requireUcCoordinator, villageInUc, namesOf } from '@/lib/ucOfficeServer';
import { cleanIssue, ISSUE_STATUS } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Community issues in the coordinator's council. VFPs report them from their
 * village; the coordinator reviews, resolves, or forwards to the CEC. Nothing
 * here is published — issues stay inside the UC Office and Admin. */
export async function GET(req) {
  const g = await requireUcCoordinator(req, new URL(req.url).searchParams.get('uc')); if (g.res) return g.res;
  const { data } = await g.sb.from('uc_issues').select('*').eq('union_council_id', g.office.union_council_id).order('created_at', { ascending: false });
  const people = await namesOf(g.sb, (data || []).map(i => i.reported_by));
  const { data: vs } = await g.sb.from('membership_villages').select('id, name').eq('union_council_id', g.office.union_council_id);
  const vName = Object.fromEntries((vs || []).map(v => [v.id, v.name]));
  return ok({ issues: (data || []).map(i => ({ ...i, village: vName[i.village_id] || null, reporter: people[i.reported_by]?.full_name || '—' })) });
}

export async function POST(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { row, errors } = cleanIssue(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  let villageId = null;
  if (b.village_id) {
    const v = await villageInUc(g.sb, g.office.union_council_id, b.village_id);
    if (!v) return fail('FORBIDDEN', 403, { message: 'That village is not in your Union Council.' });
    villageId = v.id;
  }
  const { error } = await g.sb.from('uc_issues').insert({ ...row, union_council_id: g.office.union_council_id, village_id: villageId, reported_by: g.member.id, status: 'under_review' });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the issue.' });
  return ok({ message: 'Issue recorded.' });
}

export async function PATCH(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { data: i } = await g.sb.from('uc_issues').select('*').eq('id', b.id || '').eq('union_council_id', g.office.union_council_id).maybeSingle();
  if (!i) return fail('NOT_FOUND', 404, { message: 'Issue not found.' });
  if (!['under_review', 'forwarded', 'resolved', 'closed'].includes(b.status)) return fail('INVALID', 400, { message: 'Choose a status.' });
  const note = String(b.note || '').trim().slice(0, 1000);
  const patch = { status: b.status, coordinator_note: note || i.coordinator_note, updated_at: new Date().toISOString() };
  if (b.status === 'forwarded' && !i.forwarded_at) patch.forwarded_at = new Date().toISOString();
  await g.sb.from('uc_issues').update(patch).eq('id', i.id);
  await notifyMember({ memberId: i.reported_by, actorId: g.member.id, category: 'uc_office', title: `Your issue "${i.title}" — ${ISSUE_STATUS[b.status]}`, body: note || null, link: '/member/village-office?tab=issues' });
  return ok({ message: b.status === 'forwarded' ? 'Forwarded to the CEC.' : 'Issue updated.' });
}
