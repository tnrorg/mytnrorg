import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { PURPOSES, STATUSES, composeLetter } from '@/lib/endorsements';
import { HINT, tableMissing, audit, loadMember, activeTemplate } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Endorsement letters — the list, the statistics, and starting a draft.
 *
 *   GET  ?status=&purpose=&q=&from=&to=&sort=&page=
 *        q matches member name, Membership ID or reference.
 *        → { letters, total, page, pageSize, stats }
 *   POST { member_id, purpose }  → a new draft, text composed from the active
 *        template and the member record. Ineligible members are refused.
 *
 * Statistics are real counts from the table, never estimates.
 */
const PAGE = 25;
const SORTS = {
  newest: ['created_at', false], oldest: ['created_at', true],
  issued: ['issued_at', false], reference: ['reference_no', true],
};
const LIST_COLS = 'id, member_id, purpose, status, reference_no, recipient_org, subject, issue_date, issued_at, ' +
  'created_at, created_by_name, submitted_by_name, approved_by_name, reviewed_by_name, revoked_at, member_snapshot, ' +
  'reissue_of, replaced_by, last_issue_error';

export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const u = new URL(req.url);
  const status = u.searchParams.get('status');
  const purpose = u.searchParams.get('purpose');
  const q = String(u.searchParams.get('q') || '').trim().slice(0, 60).replace(/[%_,()]/g, ' ');
  const from = u.searchParams.get('from');
  const to = u.searchParams.get('to');
  const page = Math.max(1, Number.parseInt(u.searchParams.get('page') || '1', 10) || 1);
  const [col, asc] = SORTS[u.searchParams.get('sort')] || SORTS.newest;

  // Member filter: name or Membership ID → member ids.
  let memberIds = null;
  if (q) {
    const [byName, byId] = await Promise.all([
      sb.from('membership_members').select('id').ilike('full_name', `%${q}%`).limit(200),
      sb.from('membership_members').select('id').ilike('membership_id', `%${q}%`).limit(200),
    ]);
    memberIds = [...new Set([...(byName.data || []), ...(byId.data || [])].map(m => m.id))];
  }

  let query = sb.from('endorsement_letters').select(LIST_COLS, { count: 'exact' });
  if (status && STATUSES[status]) query = query.eq('status', status);
  if (purpose && PURPOSES[purpose]) query = query.eq('purpose', purpose);
  if (/^\d{4}-\d{2}-\d{2}$/.test(from || '')) query = query.gte('issue_date', from);
  if (/^\d{4}-\d{2}-\d{2}$/.test(to || '')) query = query.lte('issue_date', to);
  if (q) {
    const refLike = `%${q.toUpperCase()}%`;
    if (memberIds.length) query = query.or(`reference_no.ilike.${refLike},member_id.in.(${memberIds.join(',')})`);
    else query = query.ilike('reference_no', refLike);
  }
  query = query.order(col, { ascending: asc, nullsFirst: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const { data, error, count } = await query;
  if (error) {
    if (tableMissing(error)) return fail('NOT_MIGRATED', 503, { message: HINT });
    return fail('LOAD_FAILED', 500, { message: error.message });
  }

  // Names for the rows on this page.
  const ids = [...new Set((data || []).map(l => l.member_id).filter(Boolean))];
  const { data: ms } = ids.length
    ? await sb.from('membership_members').select('id, full_name, membership_id').in('id', ids)
    : { data: [] };
  const mm = new Map((ms || []).map(m => [m.id, m]));

  // Statistics.
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const countOf = async (build) => {
    const r = await build(sb.from('endorsement_letters').select('id', { count: 'exact', head: true }));
    return r.count || 0;
  };
  const [issued, pending, drafts, month, rejected, revoked, approved] = await Promise.all([
    countOf(b => b.in('status', ['issued', 'revoked'])),
    countOf(b => b.eq('status', 'pending_approval')),
    countOf(b => b.eq('status', 'draft')),
    countOf(b => b.in('status', ['issued', 'revoked']).gte('issued_at', monthStart.toISOString())),
    countOf(b => b.eq('status', 'rejected')),
    countOf(b => b.eq('status', 'revoked')),
    countOf(b => b.eq('status', 'approved')),
  ]);

  return ok({
    letters: (data || []).map(l => ({
      ...l,
      member_name: mm.get(l.member_id)?.full_name || l.member_snapshot?.full_name || '(member removed)',
      membership_id: mm.get(l.member_id)?.membership_id || l.member_snapshot?.membership_id || '—',
      member_snapshot: undefined,
    })),
    total: count || 0, page, pageSize: PAGE,
    stats: { issued, pending, drafts, month, rejected, revoked, approved },
  });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const b = await readJson(req);
  if (!PURPOSES[b.purpose]) return fail('BAD_PURPOSE', 400, { message: 'Choose the purpose of the letter.' });
  const member = await loadMember(sb, String(b.member_id || ''));
  if (!member) return fail('NO_MEMBER', 404, { message: 'Member not found.' });
  if (!member.eligible) {
    return fail('INELIGIBLE', 409, {
      message: `${member.full_name} is ${member.deleted_at ? 'removed' : member.status}. Letters are issued only to members in good standing (approved or active).`,
    });
  }

  const tpl = await activeTemplate(sb, b.purpose);
  const { data: sigs } = await sb.from('endorsement_signatories').select('id').eq('active', true).order('created_at').limit(1);
  const draft = {
    member_id: member.id, purpose: b.purpose,
    request_basis: 'organizational',
    issue_date: new Date().toISOString().slice(0, 10),
    signatory_id: sigs?.[0]?.id || null,
  };
  const { subject, body } = composeLetter(tpl, member, draft);
  const { data, error } = await sb.from('endorsement_letters').insert({
    ...draft, subject, body,
    template_id: tpl.id || null, template_version: tpl.version || null,
    created_by: admin.sub || null, created_by_name: admin.username || 'admin',
  }).select('id').single();
  if (error) {
    if (tableMissing(error)) return fail('NOT_MIGRATED', 503, { message: HINT });
    return fail('CREATE_FAILED', 400, { message: error.message });
  }
  await audit(sb, data.id, 'created', admin, { to: 'draft', meta: { purpose: b.purpose, member: member.membership_id, template_version: tpl.version || null } });
  return ok({ id: data.id, message: 'Draft created from the approved template.' });
}
