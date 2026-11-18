import crypto from 'crypto';
import { requireAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { MAX_FILE_BYTES, extOf, isBlocked } from '@/lib/fileLibrary';
import { bucket } from '@/lib/fileLibraryServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Step 1 of an upload: a one-time signed URL the browser PUTs the file to.
 *
 * The file goes straight from the admin's browser to private Storage, so
 * large files are not limited by the server's ~4.5 MB request cap. The path
 * is chosen HERE — files/YYYY/MM/<random>.<ext> — so nothing the browser
 * sends can choose where a file lands. Step 2 (POST /api/admin/files)
 * records it after checking the object really arrived. */
export async function POST(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const name = String(b.name || '').trim();
  const size = Number(b.size) || 0;
  if (!name) return fail('MISSING', 400, { message: 'File name missing.' });
  if (isBlocked(name)) return fail('BLOCKED_TYPE', 400, { message: `.${extOf(name)} files (programs and scripts) cannot be stored.` });
  if (size <= 0) return fail('EMPTY', 400, { message: 'That file is empty.' });
  if (size > MAX_FILE_BYTES) return fail('TOO_LARGE', 400, { message: `That file is ${(size / 1048576).toFixed(1)} MB. The limit is ${MAX_FILE_BYTES / 1048576} MB.` });
  const ext = extOf(name);
  const now = new Date();
  const path = `files/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}${ext ? `.${ext}` : ''}`;
  const { data, error } = await bucket().createSignedUploadUrl(path);
  if (error || !data?.signedUrl) return fail('STORAGE', 500, { message: `Storage is not ready: ${error?.message || 'no upload URL'}. Check that the private bucket exists.` });
  return ok({ path, uploadUrl: data.signedUrl });
}
