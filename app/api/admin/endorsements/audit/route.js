import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { ok, fail } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Verification & audit history: every action on every letter, newest first,
   and public verification look-ups (counts only — no IPs are stored). */
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const page = Math.max(1, Number.parseInt(new URL(req.url).searchParams.get('page') || '1', 10) || 1);
  const { data, error, count } = await sb.from('endorsement_audit')
    .select('id, letter_id, action, from_status, to_status, admin_name, meta, created_at', { count: 'exact' })
    .order('created_at', { ascending: false }).range((page - 1) * 50, page * 50 - 1);
  if (error) return fail('LOAD_FAILED', 500, { message: error.message });
  const ids = [...new Set((data || []).map(a => a.letter_id).filter(Boolean))];
  const { data: ls } = ids.length ? await sb.from('endorsement_letters').select('id, reference_no, member_snapshot, member_id').in('id', ids) : { data: [] };
  const lm = new Map((ls || []).map(l => [l.id, l]));
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [v1, v2] = await Promise.all([
    sb.from('endorsement_verifications').select('id', { count: 'exact', head: true }).gte('created_at', since),
    sb.from('endorsement_verifications').select('id', { count: 'exact', head: true }).gte('created_at', since).eq('found', false),
  ]);
  return ok({
    events: (data || []).map(a => ({ ...a, reference: lm.get(a.letter_id)?.reference_no || null })),
    total: count || 0, page,
    verifications30d: { total: v1.count || 0, notFound: v2.count || 0 },
  });
}
