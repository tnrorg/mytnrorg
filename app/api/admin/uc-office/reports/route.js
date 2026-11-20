import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { notifyMember } from '@/lib/notify';
import { periodLabel } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Admin/CEC review of monthly UC reports (village reports are reviewed by the
   UC Coordinator; an admin can still read them on the UC page). */
export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const { data: r } = await sb.from('uc_reports').select('*').eq('id', b.id || '').maybeSingle();
  if (!r) return fail('NOT_FOUND', 404, { message: 'Report not found.' });
  if (r.kind !== 'uc') return fail('INVALID', 400, { message: 'Village reports are reviewed by the UC Coordinator.' });
  if (!['accept', 'return'].includes(b.action)) return fail('INVALID', 400, { message: 'Accept or return the report.' });
  if (r.status !== 'submitted') return fail('INVALID', 409, { message: 'This report has already been reviewed.' });
  const note = String(b.note || '').trim().slice(0, 1000);
  if (b.action === 'return' && !note) return fail('INVALID', 400, { message: 'Say what needs to change.' });
  await sb.from('uc_reports').update({ status: b.action === 'accept' ? 'accepted' : 'returned', review_note: note || null,
    reviewed_by: admin?.username || 'admin', reviewed_at: new Date().toISOString() }).eq('id', r.id).eq('status', 'submitted');
  await notifyMember({ memberId: r.author_id, category: 'uc_office',
    title: `UC report for ${periodLabel(r.period)} ${b.action === 'accept' ? 'accepted' : 'returned for changes'}`, body: note || null, link: '/member/uc-office?tab=reports' });
  await logAudit({ action: `UC_REPORT_${b.action.toUpperCase()}`, actor: admin?.username || 'admin', details: `${r.id} ${r.period}`, ip: clientIp(req) });
  return ok({ message: b.action === 'accept' ? 'Report accepted.' : 'Report returned to the coordinator.' });
}
