import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { ok, fail } from '@/lib/api';
import { searchMembers, loadMember } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Member picker for letters.
 *   GET ?q=   name, Membership ID, village, Union Council, field/profession,
 *             organisation, current position, or university name
 *   GET ?id=  one member
 * Returns only what a letter may state and what the picker shows — never
 * contact details, CNIC or address. Ineligible members are returned flagged,
 * so an administrator sees WHY they cannot be chosen rather than nothing. */
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const u = new URL(req.url);
  const sb = supabaseAdmin();
  const id = u.searchParams.get('id');
  if (id) {
    const m = await loadMember(sb, id);
    if (!m) return fail('NOT_FOUND', 404, { message: 'Member not found.' });
    return ok({ member: m });
  }
  const members = await searchMembers(sb, u.searchParams.get('q') || '', 20);
  return ok({ members });
}
