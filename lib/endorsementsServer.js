import 'server-only';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { notifyMember } from '@/lib/notify';
import { uploadPrivateBuffer, signPrivateDownload, deletePrivatePath } from '@/lib/privateStorage';
import { roleLabel } from '@/lib/membership/roles';
import { dedupeName } from '@/lib/membership/nameCase';
import {
  DEFAULT_TEMPLATES, ELIGIBLE_MEMBER_STATUSES, letterModel, validateLetter, verifyUrl, fileName, ORG, plain,
} from '@/lib/endorsements';
import { layoutLetter } from '@/lib/documents/letterLayout';
import { renderPdf } from '@/lib/documents/renderPdf';
import { renderSvg } from '@/lib/documents/renderSvg';
import { qrMatrix } from '@/lib/documents/qrMatrix';
import { contactFrom } from '@/lib/certificateDefaults';

/* Endorsement letters — the server side.
 *
 * ISSUANCE is one function, issueLetter(), and it is safe to run twice:
 *
 *   1. allocate the reference      (database function, atomic, idempotent)
 *   2. mint a verification token   (random; only its hash is stored)
 *   3. lay the letter out          (the canonical layout, with the signature
 *                                   and QR code that drafts never carry)
 *   4. render PDF and JPG          (both from that one layout)
 *   5. store both privately        (random paths in the private bucket)
 *   6. commit                      (one conditional update: approved → issued;
 *                                   if another attempt got there first, this
 *                                   attempt's files are deleted and its result
 *                                   discarded)
 *   7. notify the member once      (claimed with notified_at, so a retry or a
 *                                   double click cannot send two)
 *
 * Until step 6 the letter is "approved": nothing is visible to the member and
 * nothing verifies. A failure anywhere before it leaves the letter approved
 * with the error recorded, and "Retry issuance" runs the whole thing again.
 */

export const HINT = 'Administrator: run supabase/migration_endorsement_letters.sql.';
export const tableMissing = (e) => e?.code === '42P01' || e?.code === 'PGRST205' || /endorsement_/.test(e?.message || '') && /does not exist|schema cache/.test(e?.message || '');
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || ORG.site).replace(/\/$/, '');

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
export const hashToken = (t) => sha256(`tnr-doc-verify:${t}`);

/* ── Audit ──────────────────────────────────────────────────────────────── */
export async function audit(sb, letterId, action, admin, { from = null, to = null, meta = {} } = {}) {
  try {
    await sb.from('endorsement_audit').insert({
      letter_id: letterId || null, action, from_status: from, to_status: to,
      admin_id: admin?.sub || null, admin_name: admin?.username || (admin ? 'admin' : 'system'), meta,
    });
  } catch { /* never fail the action because the log did */ }
}

/* ── Members ────────────────────────────────────────────────────────────── */
const MEMBER_COLS = 'id, membership_id, full_name, first_name, last_name, gender, village, union_council, status, ' +
  'deleted_at, role, category_id, approved_at, issued_at, created_at, field_of_study, profession, current_position, ' +
  'organization_name, university_id, photo_url';
const MEMBER_COLS_MIN = 'id, membership_id, full_name, first_name, last_name, gender, village, union_council, status, ' +
  'deleted_at, role, category_id, approved_at, issued_at, created_at, field_of_study, current_position, photo_url';

async function selectMembers(sb, build) {
  let r = await build(sb.from('membership_members').select(MEMBER_COLS));
  if (r.error && /column/.test(r.error.message || '')) r = await build(sb.from('membership_members').select(MEMBER_COLS_MIN));
  return r;
}

/** Shape a member row for the letter: the facts it may state, and nothing private. */
export async function decorateMembers(sb, rows) {
  const uni = [...new Set(rows.map(r => r.university_id).filter(Boolean))];
  const cats = [...new Set(rows.map(r => r.category_id).filter(Boolean))];
  const [u, c] = await Promise.all([
    uni.length ? sb.from('tnr_universities').select('id, name').in('id', uni) : { data: [] },
    cats.length ? sb.from('membership_categories').select('id, name').in('id', cats) : { data: [] },
  ]);
  const un = new Map((u.data || []).map(x => [x.id, x.name]));
  const cn = new Map((c.data || []).map(x => [x.id, x.name]));
  return rows.map(m => ({
    id: m.id,
    membership_id: m.membership_id,
    full_name: dedupeName(m.full_name || [m.first_name, m.last_name].filter(Boolean).join(' ')),
    gender: m.gender || null,
    village: m.village || null,
    union_council: m.union_council || null,
    status: m.status,
    deleted_at: m.deleted_at || null,
    category: cn.get(m.category_id) || roleLabel(m.role || 'general'),
    member_since: m.approved_at || m.issued_at || m.created_at || null,
    university: un.get(m.university_id) || null,
    field: m.field_of_study || m.profession || null,
    position: m.current_position || null,
    eligible: ELIGIBLE_MEMBER_STATUSES.includes(m.status) && !m.deleted_at,
    photo_url: m.photo_url || null,
  }));
}

export async function loadMember(sb, id) {
  if (!id) return null;
  const { data } = await selectMembers(sb, (q) => q.eq('id', id).maybeSingle());
  if (!data) return null;
  return (await decorateMembers(sb, [data]))[0];
}

/** Search by name, Membership ID, village, Union Council, field/profession, organisation or university. */
export async function searchMembers(sb, raw, limit = 20) {
  const q = String(raw || '').trim().slice(0, 60).replace(/[%_,()]/g, ' ').replace(/\s+/g, ' ');
  if (q.length < 2) return [];
  const like = `%${q}%`;
  const cols = ['full_name', 'membership_id', 'village', 'union_council', 'field_of_study', 'profession', 'organization_name', 'current_position'];
  const found = new Map();
  const results = await Promise.all(cols.map(col =>
    selectMembers(sb, (b) => b.ilike(col, like).is('deleted_at', null).limit(limit)).catch(() => ({ data: [] }))));
  // University by name → its members.
  const { data: unis } = await sb.from('tnr_universities').select('id').ilike('name', like).limit(10).then(r => r, () => ({ data: [] }));
  if (unis?.length) {
    const r = await selectMembers(sb, (b) => b.in('university_id', unis.map(x => x.id)).is('deleted_at', null).limit(limit));
    results.push(r);
  }
  for (const r of results) for (const m of r.data || []) if (!found.has(m.id)) found.set(m.id, m);
  const rows = [...found.values()];
  // Exact ID first, then name matches, then the rest.
  const ql = q.toLowerCase();
  rows.sort((a, b) => {
    const s = (m) => (String(m.membership_id).toLowerCase() === ql ? 0 : String(m.full_name || '').toLowerCase().includes(ql) ? 1 : 2);
    return s(a) - s(b) || String(a.full_name).localeCompare(String(b.full_name));
  });
  return decorateMembers(sb, rows.slice(0, limit));
}

/* ── Signatories and templates ──────────────────────────────────────────── */
export async function loadSignatory(sb, id) {
  if (!id) return null;
  const { data } = await sb.from('endorsement_signatories').select('*').eq('id', id).maybeSingle();
  return data || null;
}

export async function activeTemplate(sb, purpose) {
  const { data } = await sb.from('endorsement_templates').select('*').eq('purpose', purpose).eq('active', true).maybeSingle();
  return data || (DEFAULT_TEMPLATES[purpose] ? { id: null, version: 0, purpose, ...DEFAULT_TEMPLATES[purpose] } : null);
}

/* ── Assets ─────────────────────────────────────────────────────────────── */
function imageSize(b) {
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50) return { w: (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19], h: (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23], format: 'PNG', mime: 'image/png' };
  // JPEG: walk to the SOF marker
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const mk = b[i + 1];
      const len = (b[i + 2] << 8) | b[i + 3];
      if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], format: 'JPEG', mime: 'image/jpeg' };
      }
      i += 2 + len;
    }
  }
  return null;
}

async function readAsset(src) {
  if (!src) return null;
  try {
    let buf;
    if (/^https?:\/\//i.test(src)) {
      const r = await fetch(src, { cache: 'no-store' });
      if (!r.ok) return null;
      buf = new Uint8Array(await r.arrayBuffer());
    } else {
      const path = await import('path');
      const fs = await import('fs/promises');
      try {
        buf = new Uint8Array(await fs.readFile(path.join(process.cwd(), 'public', src.replace(/^\/+/, ''))));
      } catch {
        const r = await fetch(`${SITE}/${src.replace(/^\/+/, '')}`, { cache: 'no-store' });
        if (!r.ok) return null;
        buf = new Uint8Array(await r.arrayBuffer());
      }
    }
    const size = imageSize(buf);
    if (!size || !size.w || !size.h) return null;
    const b64 = Buffer.from(buf).toString('base64');
    return { ...size, dataUrl: `data:${size.mime};base64,${b64}` };
  } catch {
    return null;
  }
}

/** The approved signature for a signatory: their own image, else the certificate's. */
export async function signatureSource(sb, signatory) {
  if (signatory?.signature_url) return signatory.signature_url;
  try {
    const { data } = await sb.from('certificate_settings').select('signature_url').eq('id', 1).maybeSingle();
    if (data?.signature_url) return data.signature_url;
  } catch { /* fall through */ }
  return '/signature.png';
}

/** Website · email for the letter's contact row, from Certificate Template
 *  settings (shared with the Membership Certificate). Defaults if the
 *  contact columns do not exist yet. */
export async function contactSource(sb) {
  try {
    const { data, error } = await sb.from('certificate_settings').select('contact_website, contact_email, show_contact').eq('id', 1).maybeSingle();
    if (!error && data) return contactFrom(data);
  } catch { /* defaults */ }
  return contactFrom({});
}

export async function logoSource(sb) {
  try {
    const { data } = await sb.from('certificate_settings').select('logo_url').eq('id', 1).maybeSingle();
    if (data?.logo_url) return data.logo_url;
  } catch { /* fall through */ }
  return '/tnr-logo.png';
}

/* ── Rendering ──────────────────────────────────────────────────────────── */
async function toJpg(svg) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { return { unavailable: true }; }
  const bytes = await sharp(Buffer.from(svg)).flatten({ background: '#ffffff' })
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
  return { bytes: new Uint8Array(bytes) };
}

/** Everything needed to render an issued letter. Pure: no writes. */
export async function buildIssued(sb, { letter, member, signatory, token }) {
  const [logo, signature] = await Promise.all([readAsset(await logoSource(sb)), readAsset(await signatureSource(sb, signatory))]);
  if (!logo) throw new Error('The TNR logo could not be loaded.');
  if (!signature) throw new Error('The approved signature image could not be loaded.');
  const url = verifyUrl(token, SITE);
  const model = letterModel({
    letter, member,
    signatory: { ...signatory, signature: true },
    issued: true,
    qr: qrMatrix(url),
    title: letter.document_title,
    contact: await contactSource(sb),
  });
  const layout = layoutLetter(model, { logo: { w: logo.w, h: logo.h }, signature: { w: signature.w, h: signature.h } });
  return { layout, logo, signature, url };
}

export async function renderFiles(layout, logo, signature, meta) {
  const doc = await renderPdf(layout, {
    images: { logo: { data: logo.dataUrl, format: logo.format }, signature: { data: signature.dataUrl, format: signature.format } },
    meta,
  });
  const pdf = new Uint8Array(doc.output('arraybuffer'));
  // ~200 dpi across A4 landscape: sharp enough to print, small enough to share.
  const svg = renderSvg(layout, { images: { logo: logo.dataUrl, signature: signature.dataUrl }, widthPx: 2339 });
  const jpg = await toJpg(svg);
  return { pdf, jpg };
}

/* ── Issuance ───────────────────────────────────────────────────────────── */
export async function issueLetter(sb, id, admin) {
  const { data: l0, error } = await sb.from('endorsement_letters').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!l0) return { ok: false, status: 404, message: 'Letter not found.' };
  if (l0.status === 'issued') return { ok: true, already: true, letter: l0 };
  if (l0.status !== 'approved') return { ok: false, status: 409, message: 'Only an approved letter can be issued.' };

  const member = await loadMember(sb, l0.member_id);
  const signatory = await loadSignatory(sb, l0.signatory_id);
  const v = validateLetter(l0, member);
  if (!v.ok) return { ok: false, status: 422, message: 'This letter can no longer be issued:', errors: v.errors };
  if (!signatory?.active) return { ok: false, status: 409, message: 'The signatory is no longer active.' };

  await sb.from('endorsement_letters').update({ issue_attempts: (l0.issue_attempts || 0) + 1, last_issue_error: null }).eq('id', id);

  const uploaded = [];
  try {
    // 1. reference
    const { data: ref, error: rErr } = await sb.rpc('endorsement_allocate_reference', { p_id: id });
    if (rErr) throw new Error(rErr.message);
    const reference = typeof ref === 'string' ? ref : ref?.[0]?.endorsement_allocate_reference || ref;
    const letter = { ...l0, reference_no: reference };

    // 2. token
    const token = crypto.randomBytes(24).toString('base64url');

    // 3–4. layout and files
    const tpl = l0.template_id ? (await sb.from('endorsement_templates').select('title').eq('id', l0.template_id).maybeSingle()).data : null;
    letter.document_title = tpl?.title || DEFAULT_TEMPLATES[l0.purpose]?.title;
    const { layout, logo, signature } = await buildIssued(sb, { letter, member, signatory, token });
    const { pdf, jpg } = await renderFiles(layout, logo, signature, {
      title: `${letter.document_title} — ${reference}`,
      subject: plain(letter.subject),
      keywords: `TNR, ${reference}, ${member.membership_id}`,
    });

    // 5. private storage
    const pdfPath = await uploadPrivateBuffer(pdf, 'application/pdf', 'endorsements');
    uploaded.push(pdfPath);
    let jpgPath = null;
    if (jpg.bytes) { jpgPath = await uploadPrivateBuffer(jpg.bytes, 'image/jpeg', 'endorsements'); uploaded.push(jpgPath); }

    // Record files while still approved (they are frozen once issued).
    await sb.from('endorsement_files').delete().eq('letter_id', id);
    const files = [{ letter_id: id, format: 'pdf', storage_path: pdfPath, content_hash: sha256(pdf), bytes: pdf.length }];
    if (jpgPath) files.push({ letter_id: id, format: 'jpg', storage_path: jpgPath, content_hash: sha256(jpg.bytes), bytes: jpg.bytes.length });
    const { error: fErr } = await sb.from('endorsement_files').insert(files);
    if (fErr) throw new Error(fErr.message);

    // 6. commit — conditional on still being approved
    const layoutJson = JSON.parse(JSON.stringify(layout));
    const issuedAt = new Date().toISOString();
    const { data: done, error: cErr } = await sb.from('endorsement_letters').update({
      status: 'issued',
      issued_at: issuedAt,
      verify_token_hash: hashToken(token),
      layout_snapshot: { layout: layoutJson, images: { logo: await logoSource(sb), signature: await signatureSource(sb, signatory) }, jpg_rendered: !!jpgPath },
      content_hash: sha256(JSON.stringify(layoutJson)),
      member_snapshot: {
        full_name: member.full_name, membership_id: member.membership_id, village: member.village,
        union_council: member.union_council, category: member.category, status_at_issue: member.status,
      },
      signatory_snapshot: {
        id: signatory.id, display_name: signatory.display_name, title: signatory.title, org_line: signatory.org_line,
        signature_source: await signatureSource(sb, signatory),
      },
      last_issue_error: null,
    }).eq('id', id).eq('status', 'approved').select('*');
    if (cErr) throw new Error(cErr.message);
    if (!done?.length) {
      // Someone else issued it in the meantime. Ours is surplus.
      for (const p of uploaded) await deletePrivatePath(p);
      const { data: now } = await sb.from('endorsement_letters').select('*').eq('id', id).maybeSingle();
      return { ok: true, already: true, letter: now };
    }
    const issued = done[0];
    await audit(sb, id, 'issued', admin, { from: 'approved', to: 'issued', meta: { reference, files: files.map(f => ({ format: f.format, hash: f.content_hash, bytes: f.bytes })), jpg: !!jpgPath } });

    // A reissue replaces the letter it corrects.
    if (issued.reissue_of) {
      const { data: old } = await sb.from('endorsement_letters').select('id, status, reference_no').eq('id', issued.reissue_of).maybeSingle();
      if (old?.status === 'issued') {
        await sb.from('endorsement_letters').update({
          status: 'revoked', revoked_at: issuedAt, revoked_by_name: admin?.username || 'system',
          revocation_reason: `Replaced by ${reference}`, replaced_by: id,
        }).eq('id', old.id).eq('status', 'issued');
        await audit(sb, old.id, 'revoked', admin, { from: 'issued', to: 'revoked', meta: { reason: `Replaced by ${reference}`, replaced_by: id } });
      }
    }

    // 7. notify once
    const { data: claim } = await sb.from('endorsement_letters').update({ notified_at: issuedAt })
      .eq('id', id).is('notified_at', null).select('id');
    if (claim?.length && issued.member_id) {
      const isVer = issued.purpose === 'membership_verification';
      await notifyMember({
        memberId: issued.member_id,
        title: isVer ? 'Your TNR Membership Verification Letter Is Ready' : 'Your TNR Endorsement Letter Is Ready',
        body: isVer
          ? 'Your membership verification letter has been issued by TNR and is available in your Member Portal under Certificates & Documents. You can preview and download it in PDF or JPG format.'
          : 'Your official endorsement letter has been issued by TNR and is available in your Member Portal under Certificates & Documents. You can preview and download it in PDF or JPG format.',
        link: '/member/certificates#endorsements',
        category: 'documents',
      });
      await audit(sb, id, 'member_notified', admin, {});
    }
    return { ok: true, letter: issued };
  } catch (e) {
    for (const p of uploaded) await deletePrivatePath(p);
    try { await sb.from('endorsement_files').delete().eq('letter_id', id); } catch { /* frozen only once issued */ }
    const msg = String(e?.message || e).slice(0, 500);
    await sb.from('endorsement_letters').update({ last_issue_error: msg }).eq('id', id).eq('status', 'approved');
    await audit(sb, id, 'issue_failed', admin, { meta: { error: msg } });
    return { ok: false, status: 500, message: `Issuance failed and was rolled back: ${msg} The letter is still approved — use Retry issuance.` };
  }
}

/* ── Files ──────────────────────────────────────────────────────────────── */
export async function fileLink(sb, letter, member, format) {
  const { data: f } = await sb.from('endorsement_files').select('storage_path, format').eq('letter_id', letter.id).eq('format', format).maybeSingle();
  if (!f) return null;
  return signPrivateDownload(f.storage_path, fileName(letter, member || letter.member_snapshot, format), 120);
}

/* ── Verification ───────────────────────────────────────────────────────── */
export async function verifyToken(sb, token) {
  const t = String(token || '').trim();
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return { found: false, status: 'Not Found' };
  const { data: l } = await sb.from('endorsement_letters')
    .select('id, purpose, status, reference_no, issued_at, issue_date, revoked_at, revocation_reason, show_name_on_verify, member_snapshot, signatory_snapshot, template_id, replaced_by')
    .eq('verify_token_hash', hashToken(t)).maybeSingle();
  let out = { found: false, status: 'Not Found' };
  if (l && ['issued', 'revoked'].includes(l.status)) {
    let replacement = null;
    if (l.replaced_by) {
      const { data: r } = await sb.from('endorsement_letters').select('reference_no, status').eq('id', l.replaced_by).maybeSingle();
      if (r?.status === 'issued') replacement = r.reference_no;
    }
    const { data: tpl } = l.template_id ? await sb.from('endorsement_templates').select('title').eq('id', l.template_id).maybeSingle() : { data: null };
    out = {
      found: true,
      status: l.status === 'issued' ? 'Valid' : 'Revoked',
      valid: l.status === 'issued',
      organization: ORG.full,
      document_type: tpl?.title || DEFAULT_TEMPLATES[l.purpose]?.title || 'Official Letter',
      reference: l.reference_no,
      member_name: l.show_name_on_verify ? l.member_snapshot?.full_name || null : null,
      issue_date: l.issue_date,
      issued_at: l.issued_at,
      issuing_authority: l.signatory_snapshot ? `${l.signatory_snapshot.display_name}, ${l.signatory_snapshot.title}` : ORG.full,
      revoked_at: l.status === 'revoked' ? l.revoked_at : null,
      revocation_reason: l.status === 'revoked' ? l.revocation_reason : null,
      replaced_by: replacement,
    };
  }
  try { await sb.from('endorsement_verifications').insert({ letter_id: l?.id || null, found: out.found, status: out.status }); } catch { /* best effort */ }
  return out;
}

/* Rate limit for public verification: per IP, in memory (per instance). */
const hits = new Map();
export function verifyLimited(ip, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > windowMs) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > windowMs) hits.delete(k);
  return rec.n > limit;
}

export { supabaseAdmin };
