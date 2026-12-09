import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok, fail, readJson } from '@/lib/api';
import { uploadDataUrl } from '@/lib/storage';
import { missingOnboarding, validateOnboarding } from '@/lib/membership/onboarding';
import { logMembershipAudit } from '@/lib/membership/core';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* The member's own "complete your profile" step. See lib/membership/onboarding.js.
 *
 * The member can only ever write to their OWN record (the id comes from the
 * session, never from the request), and set-once fields such as gender and
 * date of birth are accepted only while they are empty. */

const VIEW = `id, membership_id, first_name, full_name, photo_url, gender, gender_self_described,
  date_of_birth, education_level, current_position, organization_name, profession, profession_other,
  current_country, current_country_code, current_state_province, current_state_code, current_city`;

export async function GET(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const { data } = await supabaseAdmin().from('membership_members').select(VIEW).eq('id', member.id).maybeSingle();
  /* Never fall back to the guard's full row: it carries the password hash. */
  if (!data) return fail('NOT_FOUND', 404, { message: 'Could not load your details.' });
  return ok({ member: data, missing: missingOnboarding(data) });
}

export async function POST(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const b = await readJson(req);

  const { errors, patch } = validateOnboarding(b, member);
  if (Object.keys(errors).length)
    return fail('INVALID', 400, { message: 'Please complete the highlighted fields.', errors });

  // Optional photo, only when the member has none yet.
  if (b.photo_data && !member.photo_url) {
    const head = String(b.photo_data).slice(0, 40);
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(head))
      return fail('BAD_PHOTO', 400, { message: 'Photo must be a JPG, PNG or WEBP image.', errors: { photo_data: 'Use a JPG, PNG or WEBP image.' } });
    if (String(b.photo_data).length * 0.75 > 4 * 1024 * 1024)
      return fail('PHOTO_TOO_BIG', 400, { message: 'Photo must be smaller than 4 MB.', errors: { photo_data: 'Photo must be smaller than 4 MB.' } });
    try {
      const url = await uploadDataUrl(b.photo_data, 'members', { strict: true });
      if (url) patch.photo_url = url;
    } catch {
      return fail('UPLOAD_FAILED', 502, { message: 'Could not upload the photo. Please try again, or add it later from My Profile.' });
    }
  }

  patch.updated_at = new Date().toISOString();
  const sb = supabaseAdmin();
  const { error } = await sb.from('membership_members').update(patch).eq('id', member.id);
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save your details. Please try again.' });

  await logMembershipAudit({
    admin_name: 'member', action: 'PROFILE_COMPLETED', target_type: 'member',
    target_id: member.membership_id,
    reason: Object.keys(patch).filter(k => k !== 'updated_at').join(', '),
  }).catch(() => {});

  const { data } = await sb.from('membership_members').select('*').eq('id', member.id).maybeSingle();
  return ok({ saved: true, missing: missingOnboarding(data || { ...member, ...patch }) });
}
