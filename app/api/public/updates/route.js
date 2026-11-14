import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* What TNR has published lately, for visitors who are not signed in — the
 * Notifications panel shows these instead of a personal list.
 *
 * PUBLIC EVENTS ONLY, AND ONLY ONCE LIVE: is_public, not withdrawn, and past
 * their delivery time (a scheduled post does not appear before it is
 * published). University- and role-specific notices are never public. The
 * fields returned are the event's own title, description and link, which
 * repeat what the content's public page already shows — no member data, no
 * recipient counts.
 *
 * Before the migration has been run this simply returns an empty list.
 */
const FIELDS = 'id, kind, category, title, body, link, deliver_after';

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const limit = Math.min(30, Math.max(1, Number(p.get('limit')) || 15));
  const before = p.get('before');

  let q = supabaseAdmin().from('tnr_publication_events').select(FIELDS)
    .eq('is_public', true).is('withdrawn_at', null)
    .lte('deliver_after', new Date().toISOString())
    .order('deliver_after', { ascending: false })
    .limit(limit + 1);
  if (before && !Number.isNaN(Date.parse(before))) q = q.lt('deliver_after', new Date(before).toISOString());

  const { data, error } = await q;
  if (error) return ok({ updates: [], has_more: false, next_before: null });

  let rows = data || [];
  const has_more = rows.length > limit;
  if (has_more) rows = rows.slice(0, limit);
  return ok({
    updates: rows.map(r => ({
      id: r.id, category: r.category, title: r.title, body: r.body, link: r.link, created_at: r.deliver_after,
    })),
    has_more,
    next_before: has_more ? rows[rows.length - 1].deliver_after : null,
  });
}
