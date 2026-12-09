import { getMembershipStats } from '@/lib/membershipStats';
import { ok, fail } from '@/lib/api';
import { applyHomeStats } from '@/lib/homeStats';
import { readHomeStats } from '@/lib/homeStatsServer';

// Aggregate counts only — no personal data of any kind is returned here, so
// private members contribute to the totals without being individually exposed.
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export async function GET() {
  try {
    const s = await getMembershipStats();
    /* While the figures are entered by hand (Admin → Home Statistics) the
       Members page quotes the same headline numbers as the home page.
       `total` stays the number of records on file: the village chart and
       table are worked out from those records and must add up to it. */
    const setting = await readHomeStats();
    const community = applyHomeStats(s.community, setting);
    const manual = setting.mode === 'manual' && Number.isFinite(setting.values.members);
    const displayTotal = manual ? setting.values.members : s.total;
    return ok({ stats: { ...s, community, displayTotal, manualTotal: displayTotal !== s.total } });
  } catch (e) {
    return fail('STATS_FAILED', 500, { message: e.message });
  }
}
