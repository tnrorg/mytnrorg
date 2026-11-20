import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { hasLeadershipProfile, bodyForRole } from '@/lib/membership/roles';
import { uploadDataUrl } from '@/lib/storage';
import { ok, fail, readJson } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

// A council or executive member editing their own public profile from the
// portal. Deliberately narrow: they can write their own biography and
// visibility, but NOT their designation, verified badge or active state —
// those stay with the admin, so nobody can promote themselves in the UI.
const SELF_EDITABLE = [
  'qualification', 'field', 'affiliation', 'summary', 'profession',
  'organisation', 'country', 'tagline', 'intro', 'bio', 'email', 'mobile', 'cv_url',
];
const SELF_TOGGLES = ['show_email', 'show_mobile', 'accepts_guidance'];
const SELF_ARRAYS = ['expertise', 'skills', 'research_areas'];

const toArray = (v) => Array.isArray(v)
  ? v.map(x => String(x).trim()).filter(Boolean)
  : String(v || '').split('\n').map(x => x.trim()).filter(Boolean);

async function resolveProfile(member) {
  const sb = supabaseAdmin();
  if (member.leadership_profile_id) {
    const { data } = await sb.from('leadership_profiles')
      .select('*').eq('id', member.leadership_profile_id).maybeSingle();
    if (data) return data;
  }
  // Fall back to matching on email, so an admin-created profile links itself
  // the first time that person signs in.
  const { data } = await sb.from('leadership_profiles')
    .select('*').eq('email', member.email).maybeSingle();
  return data || null;
}

export async function GET(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  if (!hasLeadershipProfile(member.role))
    return fail('NOT_APPLICABLE', 403, { message: 'Your membership type does not have a public leadership profile.' });

  const profile = await resolveProfile(member);
  if (!profile)
    return ok({ profile: null, message: 'No leadership profile has been created for you yet.' });

  return ok({ profile, editable: SELF_EDITABLE, toggles: SELF_TOGGLES, arrays: SELF_ARRAYS });
}

export async function PATCH(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  if (!hasLeadershipProfile(member.role))
    return fail('NOT_APPLICABLE', 403, { message: 'Your membership type does not have a public leadership profile.' });

  const profile = await resolveProfile(member);
  if (!profile) return fail('NOT_FOUND', 404, { message: 'No leadership profile has been created for you yet.' });
  if (bodyForRole(member.role) !== profile.body)
    return fail('MISMATCH', 403, { message: 'This profile does not belong to your membership type.' });

  const b = await readJson(req);
  const patch = { updated_at: new Date().toISOString() };
  for (const f of SELF_EDITABLE) if (f in b) patch[f] = b[f] || null;
  for (const f of SELF_TOGGLES) if (f in b) patch[f] = b[f] === true;
  for (const f of SELF_ARRAYS) if (f in b) patch[f] = toArray(b[f]);
  /* The CV link appears on the public profile once approved: https only, so a
     profile can never carry a javascript: or data: link. */
  if ('cv_url' in patch && patch.cv_url) {
    const u = String(patch.cv_url).trim();
    if (!/^https:\/\/[^\s]+$/i.test(u) || u.length > 500)
      return fail('INVALID', 400, { message: 'The CV link must be a web address starting with https://' });
    patch.cv_url = u;
  }
  /* A changed CV link goes back for approval: the public profile shows a CV
     only when an admin has approved THIS link, not whichever one was approved
     before it was swapped. */
  if ('cv_url' in patch && (patch.cv_url || null) !== (profile.cv_url || null)) patch.cv_approved = false;

  if (b.photo_data) {
    const head = String(b.photo_data).slice(0, 40);
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(head))
      return fail('BAD_PHOTO', 400, { message: 'Photo must be a JPG, PNG or WEBP image.' });
    if (String(b.photo_data).length * 0.75 > 4 * 1024 * 1024)
      return fail('PHOTO_TOO_BIG', 400, { message: 'Photo must be smaller than 4 MB.' });
    try { patch.photo_url = await uploadDataUrl(b.photo_data, 'leadership', { strict: true }); }
    catch (e) { return fail('UPLOAD_FAILED', 500, { message: 'Photo upload failed: ' + e.message }); }
  }

  const sb = supabaseAdmin();
  const { data, error } = await sb.from('leadership_profiles')
    .update(patch).eq('id', profile.id).select().maybeSingle();
  if (error) return fail('SAVE_FAILED', 500, { message: error.message });

  // Remember the link so the email fallback is only ever needed once.
  if (!member.leadership_profile_id) {
    await sb.from('membership_members')
      .update({ leadership_profile_id: profile.id }).eq('id', member.id);
  }
  return ok({ profile: data });
}
