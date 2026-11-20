import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok } from '@/lib/api';
import { publicRole } from '@/lib/volunteer';

export const dynamic = 'force-dynamic';

/* Public: open volunteer roles, for /volunteer. Published roles only, and
   only the role itself — never who applied or who created it. Members apply
   from the Member Portal. */
export async function GET() {
  const { data, error } = await supabaseAdmin().from('volunteer_opportunities')
    .select('id, title, area, description, requirements, status, created_at')
    .eq('status', 'published').order('created_at', { ascending: false }).limit(50);
  if (error) return ok({ roles: [] });
  return ok({ roles: (data || []).map(publicRole) });
}
