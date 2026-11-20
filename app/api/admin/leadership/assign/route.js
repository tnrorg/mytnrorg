import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { BODY_KEYS } from '@/lib/membership/roles';
import { pgTerm } from '@/lib/pgFilter';

// Same rule the manual create path uses, so slugs stay consistent.
const slugify = (s) => String(s || '').toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

// Promote an EXISTING member to a leadership body.
//
// This is the normal path: the person already applied and was approved, so
// their name, photo, village, education and profession are already on record.
// Retyping all of that into a blank profile invites typos and a second source
// of truth — here the profile is seeded from the member record and the two are
// linked, so the member can then complete it from their own portal.

/* Which membership role a person takes when assigned to a body.
 *
 * The ambassador entry is NOT optional. Without it, assigning a member to the
 * University Ambassadors roster would look up `undefined` here and write that
 * as their role — either failing the chk_member_role constraint outright or,
 * worse, leaving them on the public ambassador page while their membership
 * record still said "general". The two must move together. */
const BODY_ROLE = {
  advisory: 'advisory',
  executive: 'cec',
  uc_team: 'uc_team',
  ambassador: 'university_ambassador',
  country_ambassador: 'country_ambassador',
};

/* Which migration an admin has to run when the database refuses a role.
 *
 * Naming the wrong file is worse than naming none: the admin runs it, nothing
 * changes, and they conclude the feature is broken rather than un-migrated. */
const ROLE_MIGRATION = {
  university_ambassador: 'supabase/migration_university_ambassadors.sql',
  country_ambassador: 'supabase/migration_country_ambassadors.sql',
};
/* Bodies whose ROLE was already legal but whose roster value needed adding to
 * leadership_profiles.body — the failure there is the profile write, not the
 * role write. */
const BODY_MIGRATION = {
  uc_team: 'supabase/migration_uc_members.sql',
};
const migrationHint = (body) =>
  `Administrator: run ${BODY_MIGRATION[body] || ROLE_MIGRATION[BODY_ROLE[body]] || 'the latest migration in supabase/'}.`;
/* The profile write refused because the roster value is not allowed yet. */
const bodyRefused = (e, body) => !!e && (e.code === '23514' || /body_check|leadership_profiles_body/.test(e.message || ''))
  && !!BODY_MIGRATION[body];

// GET ?q=  — find an approved member by membership ID, email or name.
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const q = pgTerm(new URL(req.url).searchParams.get('q'));
  if (q.length < 2) return ok({ members: [] });

  const { data, error } = await supabaseAdmin().from('membership_members')
    .select('id, membership_id, full_name, email, photo_url, village, union_council, ' +
            'education_level, field_of_study, current_position, role, leadership_profile_id')
    .in('status', ['approved', 'active'])
    .is('deleted_at', null)
    .or(`membership_id.ilike.%${q}%,email.ilike.%${q}%,full_name.ilike.%${q}%`)
    .limit(10);
  if (error) return fail('SEARCH_FAILED', 500, { message: error.message });
  return ok({ members: data || [] });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  /* REJECTED, NOT DEFAULTED.
   *
   * This read `b.body === 'executive' ? 'executive' : 'advisory'` — a two-way
   * ternary guarding a list that now has four entries. Every body it did not
   * name was silently rewritten to 'advisory', so assigning a member as an
   * ambassador of either kind filed them on the Advisory Council and set the
   * advisory role to match. That is the same "the ambassadors and the advisory
   * are mixed" fault that was traced to the roster before, from a second
   * source nobody had looked at.
   *
   * Validating against BODY_KEYS means a body added to the vocabulary works
   * here with no edit, and an unrecognised one is an error the caller sees —
   * never a quiet reassignment to whichever body happened to be the default. */
  const body = BODY_KEYS.includes(b.body) ? b.body : null;
  if (!body) return fail('INVALID', 400, {
    message: 'Choose which leadership body to assign this member to.' });

  const identifier = pgTerm(b.identifier, 120);
  if (!identifier) return fail('INVALID', 400, { message: 'Enter a Membership ID or email.' });

  const sb = supabaseAdmin();
  const { data: matches } = await sb.from('membership_members')
    .select('*')
    .in('status', ['approved', 'active'])
    .is('deleted_at', null)
    .or(`membership_id.eq.${identifier},email.eq.${identifier.toLowerCase()}`)
    .limit(2);

  const member = (matches || [])[0];
  if (!member) return fail('NOT_FOUND', 404, {
    message: 'No approved member found with that Membership ID or email.' });

  // Already assigned? Update the existing profile rather than creating a second.
  if (member.leadership_profile_id) {
    const { data: existing } = await sb.from('leadership_profiles')
      .select('id, body, slug').eq('id', member.leadership_profile_id).maybeSingle();
    if (existing) {
      const patch = { body, designation: b.designation || null, active: true,
                      verified: true, updated_at: new Date().toISOString() };
      /* Only written when the caller sent one, so re-assigning someone does
       * not wipe an affiliation that was filled in by hand on the edit form. */
      if (b.affiliation !== undefined) {
        patch.affiliation = String(b.affiliation || '').trim() || null;
      }
      let { error: upErr } = await sb.from('leadership_profiles')
        .update({ ...patch, member_id: member.id }).eq('id', existing.id);
      if (upErr && /member_id/.test(upErr.message || '')) {
        ({ error: upErr } = await sb.from('leadership_profiles').update(patch).eq('id', existing.id));
      }
      /* Stop BEFORE the role changes if the profile did not move — otherwise
       * the member's role says one body while the public roster says another. */
      if (upErr) return fail('ASSIGN_FAILED', 500, {
        message: bodyRefused(upErr, body)
          ? 'The database does not accept this roster yet, so nothing was changed.'
          : 'The profile could not be moved, so nothing was changed.',
        detail: bodyRefused(upErr, body) ? migrationHint(body) : String(upErr.message || '').slice(0, 160),
      });
      /* The role change is checked, not fired and forgotten.
       *
       * This used to be an unawaited-in-spirit `await` with no error branch,
       * and it cost real data: twenty-five members were assigned as
       * University Ambassadors, every profile moved correctly, and not one
       * membership role changed — because chk_member_role was still refusing
       * the new value and the rejection was thrown away. The admin screen said
       * "Moved", the public roster showed them, and the members directory went
       * on badging all of them "Advisory Council". A silent write failure on a
       * two-table operation leaves the two tables disagreeing for ever. */
      const { error: roleErr } = await sb.from('membership_members')
        .update({ role: BODY_ROLE[body] }).eq('id', member.id);

      if (roleErr) {
        const needsMigration = /chk_member_role/.test(roleErr.message || '')
          || roleErr.code === '23514';
        return fail('ROLE_NOT_SET', 500, {
          message: needsMigration
            ? 'The profile moved, but this member’s role could not be set — '
              + 'the database does not accept that role yet.'
            : 'The profile moved, but this member’s role could not be set.',
          detail: needsMigration
            ? migrationHint(body)
            : String(roleErr.message || '').slice(0, 160),
        });
      }

      await logAudit({ action: 'LEADERSHIP_REASSIGNED', actor: admin.username,
        details: `${member.membership_id} → ${body} (role ${BODY_ROLE[body]})`, ip: clientIp(req) });
      return ok({ profile: existing, moved: true });
    }
  }

  // Seed the profile from the member's own record.
  let slug = slugify(member.full_name || member.membership_id);
  const { data: clash } = await sb.from('leadership_profiles')
    .select('id').eq('body', body).eq('slug', slug).maybeSingle();
  if (clash) slug = `${slug}-${member.membership_id.toLowerCase()}`;

  // `member_id` arrives with migration_leadership_member_link.sql. On a
  // database where that has not been run yet the insert would fail outright,
  // so the column is added separately and retried without it — the assignment
  // still succeeds, just without the cascade link until the migration runs.
  const baseRow = {
    body, slug,
    name: member.full_name,
    designation: b.designation || null,
    /* The university, for an ambassador. Falls back to the organisation on
     * the member's own record — a student who filled in their institution at
     * registration should not have to have it retyped here. */
    affiliation: String(b.affiliation || '').trim()
      || (body === 'uc_team' ? member.union_council : member.organization_name) || null,
    qualification: member.education_level || null,
    field: member.field_of_study || null,
    profession: member.current_position || null,
    photo_url: member.photo_url || null,
    email: member.email || null,
    mobile: member.mobile || null,
    // Contact stays private until the member or an admin publishes it.
    show_email: false, show_mobile: false,
    // Assigning from an approved member record IS the verification: an admin
    // has confirmed a real, approved member into a leadership body.
    verified: true,
    active: true,
    sort_order: Number(b.sort_order) || 0,
  };

  let { data: profile, error } = await sb.from('leadership_profiles')
    .insert({ ...baseRow, member_id: member.id }).select().maybeSingle();
  if (error && /member_id/.test(error.message || '')) {
    ({ data: profile, error } = await sb.from('leadership_profiles')
      .insert(baseRow).select().maybeSingle());
  }
  if (error) return fail('ASSIGN_FAILED', 500, bodyRefused(error, body)
    ? { message: 'The database does not accept this roster yet, so nothing was changed.', detail: migrationHint(body) }
    : { message: error.message });

  /* Checked, for the same reason as the move path above — this is the other
   * half of the same two-table operation, and it failed in exactly the same
   * silent way. The profile is already written at this point, so the error
   * says so plainly rather than implying nothing happened. */
  const { error: roleErr } = await sb.from('membership_members')
    .update({ role: BODY_ROLE[body], leadership_profile_id: profile.id })
    .eq('id', member.id);

  if (roleErr) {
    const needsMigration = /chk_member_role/.test(roleErr.message || '')
      || roleErr.code === '23514';
    return fail('ROLE_NOT_SET', 500, {
      message: needsMigration
        ? 'The profile was created, but this member’s role could not be set — '
          + 'the database does not accept that role yet.'
        : 'The profile was created, but this member’s role could not be set.',
      detail: needsMigration
        ? migrationHint(body)
        : String(roleErr.message || '').slice(0, 160),
    });
  }

  await logAudit({ action: 'LEADERSHIP_ASSIGNED', actor: admin.username,
    details: `${member.membership_id} (${member.full_name}) → ${body}`, ip: clientIp(req) });

  return ok({ profile, member: { membership_id: member.membership_id, full_name: member.full_name } });
}
