import { supabaseAdmin } from '@/lib/supabaseServer';
import { uploadDataUrl } from '@/lib/storage';
import { ok, fail, readJson } from '@/lib/api';
import { validateApplication } from '@/lib/cec';
import { sendNotice } from '@/lib/mailer';
import { clientIp } from '@/lib/audit';
import { throttle, lockoutMessage } from '@/lib/loginGuard';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';


const TEXT = [
  'full_name', 'email', 'mobile', 'education_level', 'current_position',
  'organisation', 'union_council', 'village', 'membership_id',
  'relevant_experience', 'scenario_answer', 'challenge_answer',
  'leadership_answer', 'vision_answer',
];

export async function POST(req) {
  /* Public and unauthenticated, and it uploads files: limited per IP so it
     cannot be used to flood the committee or as free file hosting. */
  const gate = await throttle('cec-apply', clientIp(req), { max: 5, windowMinutes: 60, lockMinutes: 60 });
  if (gate.blocked) return fail('RATE_LIMITED', 429, { message: lockoutMessage(gate.retryAfter) });

  const b = await readJson(req);
  const sb = supabaseAdmin();

  // Validated with the same function the form uses, so a submission that the
  // browser let through cannot be rejected here for a different reason — and a
  // request that bypasses the form entirely is still checked.
  const errors = validateApplication(b);
  if (Object.keys(errors).length) {
    return fail('INVALID', 400, { message: 'Some answers are missing or too short.', errors });
  }

  // The advert must still be accepting. Checked server-side: a form left open
  // in a tab past the deadline would otherwise still submit.
  const { data: vacancy } = await sb.from('cec_vacancies')
    .select('id, title, status, closes_on').eq('id', b.vacancy_id).maybeSingle();
  if (!vacancy) return fail('NO_VACANCY', 404, { message: 'That position is no longer listed.' });

  const today = new Date().toISOString().slice(0, 10);
  if (vacancy.status !== 'open' || (vacancy.closes_on && vacancy.closes_on < today)) {
    return fail('CLOSED', 409, {
      message: `Applications for ${vacancy.title} are closed.`,
    });
  }

  const row = { vacancy_id: vacancy.id, declaration_accepted: true };
  for (const f of TEXT) row[f] = String(b[f] ?? '').trim();
  row.email = row.email.toLowerCase();

  /* CV: a PDF uploaded with the form, nothing else. This route is public —
     without the check anyone could store any file type here, or paste an
     outside link that admins would later open as "the applicant's CV". */
  if (b.cv_data) {
    if (!/^data:application\/pdf;base64,/i.test(String(b.cv_data).slice(0, 40)))
      return fail('BAD_CV', 400, { message: 'The CV must be a PDF file.' });
    try { row.cv_url = await uploadDataUrl(b.cv_data, 'cec', { strict: true, types: ['application/pdf'], maxBytes: 3 * 1024 * 1024 }); }
    catch { return fail('UPLOAD_FAILED', 500, { message: 'The CV could not be uploaded. Please try again.' }); }
    if (!row.cv_url) return fail('BAD_CV', 400, { message: 'The CV must be a PDF under 3 MB.' });
  }

  /* Passport photograph.
   *
   * Type and size are checked HERE, not only in the browser: this endpoint is
   * public and anyone can post to it directly. Without the check, the format
   * restriction on the form would be a suggestion — and an unbounded upload is
   * how a public endpoint becomes someone else's file host.
   *
   * Base64 inflates by roughly a third, and Vercel rejects bodies over 4.5 MB
   * before this code runs at all, so the limit has to sit under that. */
  if (b.photo_data) {
    const head = String(b.photo_data).slice(0, 40);
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(head))
      return fail('BAD_PHOTO', 400, { message: 'Photo must be a JPG, PNG or WEBP image.' });
    if (String(b.photo_data).length * 0.75 > 4 * 1024 * 1024)
      return fail('PHOTO_TOO_BIG', 400, { message: 'Photo must be smaller than 4 MB.' });
    try { row.photo_url = await uploadDataUrl(b.photo_data, 'cec', { strict: true }); }
    catch { return fail('UPLOAD_FAILED', 500, { message: 'The photo could not be uploaded. Please try again.' }); }
  }

  const { data, error } = await sb.from('cec_applications').insert(row).select('id').maybeSingle();
  if (error) {
    // 23505 is the one-per-email-per-position index. Saying so plainly beats
    // "save failed", which sends people round the form again.
    if (error.code === '23505') {
      return fail('DUPLICATE', 409, {
        message: `You have already applied for ${vacancy.title} with this email address.`,
      });
    }
    console.error('[cec apply] insert failed:', error.message);
    return fail('SAVE_FAILED', 500, { message: 'Your application could not be saved. Please try again shortly.' });
  }

  // Reference assigned AFTER a successful insert: a sequence does not roll
  // back, so drawing it first would burn a number on every failed attempt.
  let reference_no = null;
  try {
    // `nextval_text` is the project's existing sequence helper — added with
    // migration_membership_phase1.sql and locked down from public roles.
    const { data: seq } = await sb.rpc('nextval_text', { seq_name: 'cec_application_seq' });
    if (seq) {
      reference_no = `TNR-CEC-${String(seq).padStart(4, '0')}`;
      await sb.from('cec_applications').update({ reference_no }).eq('id', data.id);
    }
  } catch { /* the application is saved either way; the reference is a nicety */ }

  // Notifications are best-effort and deliberately last: the application is
  // already saved, and a mail server having a bad day must not turn a
  // successful submission into an error the applicant sees.
  const site = process.env.NEXT_PUBLIC_SITE_URL || '';
  try {
    await sendNotice({
      to: row.email,
      subject: `TNR — application received${reference_no ? ` (${reference_no})` : ''}`,
      heading: 'We have received your application',
      body: `Dear ${row.full_name},\n\nThank you for applying for the position of `
        + `${vacancy.title} on the Central Executive Committee of Tehreek-e-Nojawanan Roundu.\n\n`
        + (reference_no ? `Your reference number is ${reference_no}. Please quote it in any correspondence.\n\n` : '')
        + `The selection panel will review all applications after the closing date and `
        + `will contact you directly about the next steps.`,
    });
  } catch { /* saved regardless */ }

  const alertTo = process.env.ADMIN_NOTIFY_EMAIL;
  if (alertTo) {
    try {
      await sendNotice({
        to: alertTo,
        subject: `New CEC application — ${vacancy.title}`,
        heading: 'New Executive Committee application',
        body: `${row.full_name} has applied for ${vacancy.title}.\n\n`
          + `Reference: ${reference_no || '—'}\nEmail: ${row.email}\nPhone: ${row.mobile}`,
        ctaText: 'Open the admin panel',
        ctaUrl: site ? `${site}/admin` : undefined,
      });
    } catch { /* saved regardless */ }
  }

  return ok({
    reference_no,
    position: vacancy.title,
    message: 'Your application has been submitted.',
  });
}
