import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { KINDS, MAX_FILE_BYTES, extOf, isBlocked, titleFromName, previewable, kindOf } from '@/lib/fileLibrary';
import { HINT, tableMissing, PATH_RE, storedObject, fileAudit, cleanText, cleanNotes, cleanDate, bucket } from '@/lib/fileLibraryServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* TNR Files — list and record.
 *
 *   GET  ?q=&topic=&kind=&from=&to=&sort=&page=&trash=1
 *        q searches title, original file name, topic and notes.
 *        → { files, total, page, pageSize, topics, stats }
 *        Image rows carry a short-lived signed thumbnail URL.
 *   POST { path, original_name, title?, topic?, document_date?, notes? }
 *        Step 2 of an upload: records a file once Storage confirms it arrived.
 */
const PAGE = 48;
const SORTS = {
  newest: ['created_at', false], oldest: ['created_at', true],
  date: ['document_date', false], name: ['title', true], size: ['size_bytes', false],
};
const COLS = 'id, title, original_name, storage_path, mime_type, extension, size_bytes, topic, document_date, notes, uploaded_by_name, updated_by_name, created_at, updated_at, deleted_at, deleted_by_name';

export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const u = new URL(req.url);
  const trash = u.searchParams.get('trash') === '1';
  const q = String(u.searchParams.get('q') || '').trim().slice(0, 80).replace(/[%_,()]/g, ' ').trim();
  const topic = String(u.searchParams.get('topic') || '').trim().slice(0, 80);
  const kind = u.searchParams.get('kind');
  const from = cleanDate(u.searchParams.get('from'));
  const to = cleanDate(u.searchParams.get('to'));
  const page = Math.max(1, Number.parseInt(u.searchParams.get('page') || '1', 10) || 1);
  const [col, asc] = SORTS[u.searchParams.get('sort')] || SORTS.newest;

  let query = sb.from('tnr_files').select(COLS, { count: 'exact' });
  query = trash ? query.not('deleted_at', 'is', null) : query.is('deleted_at', null);
  if (q) query = query.or(`title.ilike.%${q}%,original_name.ilike.%${q}%,topic.ilike.%${q}%,notes.ilike.%${q}%`);
  if (topic === '__none') query = query.is('topic', null);
  else if (topic) query = query.ilike('topic', topic);
  if (kind && KINDS[kind]) {
    if (kind === 'other') {
      const known = Object.values(KINDS).flatMap(k => k.ext);
      query = query.or(`extension.is.null,extension.not.in.(${known.join(',')})`);
    } else query = query.in('extension', KINDS[kind].ext);
  }
  if (from) query = query.gte('document_date', from);
  if (to) query = query.lte('document_date', to);
  query = query.order(col, { ascending: asc, nullsFirst: false }).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const { data, error, count } = await query;
  if (error) {
    if (tableMissing(error)) return fail('NOT_MIGRATED', 503, { message: HINT });
    return fail('LOAD_FAILED', 500, { message: error.message });
  }

  // Thumbnails for images on this page, signed for 10 minutes.
  const imgs = (data || []).filter(f => kindOf(f.extension) === 'image' && f.extension !== 'heic' && f.extension !== 'heif' && f.extension !== 'tif' && f.extension !== 'tiff');
  const thumbs = new Map();
  if (imgs.length) {
    const { data: urls } = await bucket().createSignedUrls(imgs.map(f => f.storage_path), 600);
    for (const x of urls || []) if (x?.signedUrl) thumbs.set(x.path, x.signedUrl);
  }

  // Topics (with counts) and totals across the whole live library.
  const { data: all } = await sb.from('tnr_files').select('topic, size_bytes').is('deleted_at', null).limit(10000);
  const tmap = new Map();
  let bytes = 0;
  for (const f of all || []) {
    bytes += Number(f.size_bytes) || 0;
    if (!f.topic) continue;
    const k = f.topic.trim().toLowerCase();
    const cur = tmap.get(k) || { topic: f.topic.trim(), count: 0 };
    cur.count++; tmap.set(k, cur);
  }
  const { count: trashed } = await sb.from('tnr_files').select('id', { count: 'exact', head: true }).not('deleted_at', 'is', null);

  return ok({
    files: (data || []).map(({ storage_path, ...f }) => ({ ...f, thumb_url: thumbs.get(storage_path) || null, previewable: previewable(f.extension) })),
    total: count || 0, page, pageSize: PAGE,
    topics: [...tmap.values()].sort((a, b) => a.topic.localeCompare(b.topic)),
    stats: { files: (all || []).length, bytes, trashed: trashed || 0 },
  });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const b = await readJson(req);
  const path = String(b.path || '');
  const original = String(b.original_name || '').trim().slice(0, 255);
  if (!PATH_RE.test(path)) return fail('BAD_PATH', 400, { message: 'Unknown upload. Please upload the file again.' });
  if (!original) return fail('MISSING', 400, { message: 'File name missing.' });
  if (isBlocked(original)) return fail('BLOCKED_TYPE', 400, { message: 'Programs and scripts cannot be stored.' });
  const ext = extOf(original);
  if (ext && !path.endsWith(`.${ext}`)) return fail('BAD_PATH', 400, { message: 'The upload does not match this file.' });

  // Trust Storage, not the browser, for what arrived.
  const obj = await storedObject(path);
  if (!obj) return fail('NOT_UPLOADED', 400, { message: 'The file did not reach storage. Please try again.' });
  if (obj.size > MAX_FILE_BYTES) {
    try { await bucket().remove([path]); } catch { /* best effort */ }
    return fail('TOO_LARGE', 400, { message: 'That file is over the size limit.' });
  }

  const row = {
    title: cleanText(b.title, 200) || titleFromName(original),
    original_name: original,
    storage_path: path,
    mime_type: obj.mime || cleanText(b.mime_type, 120),
    extension: ext || null,
    size_bytes: obj.size,
    topic: cleanText(b.topic, 80),
    document_date: cleanDate(b.document_date),
    notes: cleanNotes(b.notes),
    uploaded_by: admin.sub || null,
    uploaded_by_name: admin.username || 'admin',
  };
  const { data, error } = await sb.from('tnr_files').insert(row).select('id, title').single();
  if (error) {
    if (tableMissing(error)) return fail('NOT_MIGRATED', 503, { message: HINT });
    if (/duplicate|unique/i.test(error.message)) return fail('DUPLICATE', 409, { message: 'This upload was already recorded.' });
    return fail('SAVE_FAILED', 400, { message: error.message });
  }
  await fileAudit(sb, data.id, 'uploaded', admin, { name: original, size: obj.size, topic: row.topic });
  return ok({ id: data.id, message: `Saved “${data.title}”.` });
}
