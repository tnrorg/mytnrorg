import 'server-only';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { PRIVATE_BUCKET } from '@/lib/privateStorage';

/* TNR Files — server helpers. */

export const HINT = 'Administrator: run supabase/migration_tnr_files.sql.';
export const tableMissing = (e) => e?.code === '42P01' || e?.code === 'PGRST205' || (/tnr_file/.test(e?.message || '') && /does not exist|schema cache/.test(e?.message || ''));
export const bucket = () => supabaseAdmin().storage.from(PRIVATE_BUCKET);
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Paths we issue: files/YYYY/MM/<uuid>.<ext>  (no user text in the path at all)
export const PATH_RE = /^files\/\d{4}\/\d{2}\/[0-9a-f-]{36}(\.[a-z0-9]{1,10})?$/;

export async function fileAudit(sb, fileId, action, admin, meta = {}) {
  try { await sb.from('tnr_file_audit').insert({ file_id: fileId || null, action, admin_name: admin?.username || 'admin', meta }); }
  catch { /* never fail the action because of the log */ }
}

/** Size and type of an object as Storage recorded it — not as the browser claimed. */
export async function storedObject(path) {
  const dir = path.slice(0, path.lastIndexOf('/'));
  const name = path.slice(path.lastIndexOf('/') + 1);
  const { data, error } = await bucket().list(dir, { search: name, limit: 5 });
  if (error) return null;
  const o = (data || []).find(x => x.name === name);
  if (!o) return null;
  return { size: Number(o.metadata?.size ?? o.metadata?.contentLength ?? 0), mime: o.metadata?.mimetype || null };
}

export const cleanText = (v, max) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return s ? s.slice(0, max) : null; };
export const cleanNotes = (v) => { const s = String(v ?? '').replace(/\r\n/g, '\n').trim(); return s ? s.slice(0, 2000) : null; };
export const cleanDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? v : null);
