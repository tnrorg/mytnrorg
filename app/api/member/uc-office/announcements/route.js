import { ok, fail, readJson } from '@/lib/api';
import { notifyMembers } from '@/lib/notify';
import { requireUcCoordinator } from '@/lib/ucOfficeServer';
import { cleanAnnouncement, APPROVED_STATUSES } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Announcements from the coordinator to the council's VFPs, or to all of its
   approved members, delivered through the existing portal notifications. */
export async function POST(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { sb, office, member } = g;
  const { row, errors } = cleanAnnouncement(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const { error } = await sb.from('uc_announcements').insert({ ...row, union_council_id: office.union_council_id, author_id: member.id });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the announcement.' });
  const { data: who } = row.audience === 'vfps'
    ? await sb.from('vfp_appointments').select('member_id').eq('union_council_id', office.union_council_id).eq('status', 'active')
    : await sb.from('membership_members').select('id').eq('union_council_id', office.union_council_id).in('status', APPROVED_STATUSES).is('deleted_at', null);
  const ids = (who || []).map(w => w.member_id || w.id);
  const sent = await notifyMembers(ids, { actorId: member.id, category: 'uc_office', title: `${office.name}: ${row.title}`, body: row.body,
    link: row.audience === 'vfps' ? '/member/village-office' : '/member/notifications' });
  return ok({ message: `Announcement sent to ${sent.sent} ${row.audience === 'vfps' ? 'Village Focal Person(s)' : 'member(s)'}.` });
}
