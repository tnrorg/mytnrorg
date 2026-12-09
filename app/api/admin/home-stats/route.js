import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { getMembershipStats } from '@/lib/membershipStats';
import { HOME_STATS_KEY, cleanHomeStats } from '@/lib/homeStats';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Admin → Home Statistics: choose between live figures and figures entered by
 * hand for the six tiles under the home-page hero. See lib/homeStats.js. */

async function liveFigures() {
  const out = {};
  try {
    const s = await getMembershipStats();
    Object.assign(out, s.community || {});
  } catch { /* the form still loads; live column shows a dash */ }
  try {
    const { data } = await supabaseAdmin()
      .from('site_counters').select('value').eq('key', 'visits').maybeSingle();
    if (data) out.visits = Number(data.value) || 0;
  } catch { /* counter table missing */ }
  return out;
}

export async function GET(req) {
  const { res } = await requireAdmin(req);
  if (res) return res;

  const { data, error } = await supabaseAdmin()
    .from('membership_settings').select('value, updated_by, updated_at')
    .eq('key', HOME_STATS_KEY).maybeSingle();
  if (error) return fail('LOAD_FAILED', 500, { message: 'Could not load the home statistics setting.' });

  return ok({
    setting: cleanHomeStats(data?.value),
    live: await liveFigures(),
    updated_by: data?.updated_by || null,
    updated_at: data?.updated_at || null,
  });
}

export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req);
  if (res) return res;

  const b = await readJson(req);
  const setting = cleanHomeStats(b);

  const { error } = await supabaseAdmin().from('membership_settings').upsert({
    key: HOME_STATS_KEY,
    value: JSON.stringify(setting),
    updated_by: admin?.username || 'admin',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'key' });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the home statistics.' });

  await logAudit({
    action: 'HOME_STATS_UPDATED',
    actor: admin?.username || 'admin',
    details: `mode=${setting.mode}; ${Object.entries(setting.values).map(([k, v]) => `${k}=${v}`).join(', ') || 'no manual values'}`,
    ip: clientIp(req),
  });
  return ok({ setting, message: setting.mode === 'manual' ? 'Saved. The home page now shows your figures.' : 'Saved. The home page now shows live figures.' });
}
