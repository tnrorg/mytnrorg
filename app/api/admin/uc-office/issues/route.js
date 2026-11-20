import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { notifyMembers } from '@/lib/notify';
import { ISSUE_STATUS } from '@/lib/ucOffice';
import { coordinatorIds } from '@/lib/ucOfficeServer';

export const dynamic = 'force-dynamic';

/* The CEC's response to a community issue (usually one a coordinator forwarded). */
export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const { data: i } = await sb.from('uc_issues').select('*').eq('id', b.id || '').maybeSingle();
  if (!i) return fail('NOT_FOUND', 404, { message: 'Issue not found.' });
  if (!['under_review', 'forwarded', 'resolved', 'closed'].includes(b.status)) return fail('INVALID', 400, { message: 'Choose a status.' });
  const note = String(b.note || '').trim().slice(0, 1000);
  await sb.from('uc_issues').update({ status: b.status, admin_note: note || i.admin_note, updated_at: new Date().toISOString() }).eq('id', i.id);
  const coords = await coordinatorIds(sb, i.union_council_id);
  const msg = { category: 'uc_office', title: `Issue "${i.title}" — ${ISSUE_STATUS[b.status]}`, body: note || null };
  await notifyMembers(coords, { ...msg, link: '/member/uc-office?tab=issues' });
  if (i.reported_by && !coords.includes(i.reported_by)) await notifyMembers([i.reported_by], { ...msg, link: '/member/village-office?tab=issues' });
  await logAudit({ action: 'UC_ISSUE_UPDATED', actor: admin?.username || 'admin', details: `${i.id} → ${b.status}`, ip: clientIp(req) });
  return ok({ message: 'Issue updated.' });
}
