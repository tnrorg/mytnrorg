import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { downloadName } from '@/lib/fileLibrary';
import { UUID, bucket, fileAudit, cleanText, cleanNotes, cleanDate } from '@/lib/fileLibraryServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* One file.
 *   GET    ?mode=view|download → { url }  a 5-minute signed link (download
 *          links save under the file's title with its original extension)
 *   PATCH  { title?, topic?, document_date?, notes? }  edit details
 *          { restore: true }                            bring back from Trash
 *   DELETE                 → move to Trash (any admin with the Documents area)
 *          ?permanent=1    → delete for good, file included (super admin, Trash only)
 */
async function load(sb, id) {
  const { data } = await sb.from('tnr_files').select('*').eq('id', id).maybeSingle();
  return data || null;
}

export async function GET(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'File not found.' });
  const sb = supabaseAdmin();
  const f = await load(sb, id);
  if (!f) return fail('NOT_FOUND', 404, { message: 'File not found.' });
  const mode = new URL(req.url).searchParams.get('mode') === 'download' ? 'download' : 'view';
  const opts = mode === 'download' ? { download: downloadName(f.title, f.extension) } : undefined;
  const { data, error } = await bucket().createSignedUrl(f.storage_path, 300, opts);
  if (error || !data?.signedUrl) return fail('UNAVAILABLE', 404, { message: 'The stored file could not be found.' });
  if (mode === 'download') await fileAudit(sb, id, 'downloaded', admin);
  return ok({ url: data.signedUrl });
}

export async function PATCH(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'File not found.' });
  const sb = supabaseAdmin();
  const f = await load(sb, id);
  if (!f) return fail('NOT_FOUND', 404, { message: 'File not found.' });
  const b = await readJson(req);
  const patch = { updated_at: new Date().toISOString(), updated_by_name: admin.username || 'admin' };
  if (b.restore === true) {
    if (!f.deleted_at) return fail('NOT_IN_TRASH', 409, { message: 'This file is not in Trash.' });
    patch.deleted_at = null; patch.deleted_by_name = null;
  } else {
    if (f.deleted_at) return fail('IN_TRASH', 409, { message: 'Restore the file before editing it.' });
    if ('title' in b) { const t = cleanText(b.title, 200); if (!t) return fail('MISSING', 400, { message: 'A title is required.' }); patch.title = t; }
    if ('topic' in b) patch.topic = cleanText(b.topic, 80);
    if ('document_date' in b) patch.document_date = cleanDate(b.document_date);
    if ('notes' in b) patch.notes = cleanNotes(b.notes);
  }
  const { data, error } = await sb.from('tnr_files').update(patch).eq('id', id).select('id, title, topic, document_date, notes, deleted_at').single();
  if (error) return fail('SAVE_FAILED', 400, { message: error.message });
  await fileAudit(sb, id, b.restore ? 'restored' : 'edited', admin, b.restore ? {} : { fields: Object.keys(patch).filter(k => !['updated_at', 'updated_by_name'].includes(k)) });
  return ok({ file: data, message: b.restore ? 'Restored.' : 'Saved.' });
}

export async function DELETE(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'File not found.' });
  const sb = supabaseAdmin();
  const f = await load(sb, id);
  if (!f) return fail('NOT_FOUND', 404, { message: 'File not found.' });
  const permanent = new URL(req.url).searchParams.get('permanent') === '1';

  if (!permanent) {
    if (f.deleted_at) return fail('IN_TRASH', 409, { message: 'Already in Trash.' });
    const { error } = await sb.from('tnr_files').update({ deleted_at: new Date().toISOString(), deleted_by_name: admin.username || 'admin' }).eq('id', id);
    if (error) return fail('FAILED', 400, { message: error.message });
    await fileAudit(sb, id, 'trashed', admin, { title: f.title });
    return ok({ message: 'Moved to Trash. It can be restored from there.' });
  }

  if (!isSuperAdmin(admin)) return fail('FORBIDDEN', 403, { message: 'Only a super admin can delete a file permanently.' });
  if (!f.deleted_at) return fail('NOT_IN_TRASH', 409, { message: 'Move the file to Trash first.' });
  const { error: sErr } = await bucket().remove([f.storage_path]);
  if (sErr) return fail('STORAGE', 500, { message: `The stored file could not be removed: ${sErr.message}` });
  const { error } = await sb.from('tnr_files').delete().eq('id', id);
  if (error) return fail('FAILED', 400, { message: error.message });
  await fileAudit(sb, id, 'deleted_permanently', admin, { title: f.title, name: f.original_name, size: f.size_bytes });
  return ok({ message: 'Deleted permanently.' });
}
