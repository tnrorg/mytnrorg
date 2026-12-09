/* Server-side reader for the hand-entered home-page figures (lib/homeStats.js).
 *
 * The home page, the Statistics pages and the Members page all quote a member
 * total. They read the admin's setting through this one function so that,
 * while the figures are on manual, every page shows the same number.
 */
import { HOME_STATS_KEY, cleanHomeStats } from '@/lib/homeStats';

/** The stored setting as { mode, values }. Any failure means automatic. */
export async function readHomeStats() {
  try {
    const { supabaseAdmin } = await import('@/lib/supabaseServer');
    const { data } = await supabaseAdmin()
      .from('membership_settings').select('value').eq('key', HOME_STATS_KEY).maybeSingle();
    return cleanHomeStats(data?.value);
  } catch {
    return cleanHomeStats(null);
  }
}

/** The hand-entered member figure, or null when it should be counted live. */
export async function manualMemberTotal() {
  const s = await readHomeStats();
  if (s.mode !== 'manual') return null;
  return Number.isFinite(s.values.members) ? s.values.members : null;
}
