/* TNR Files — shared vocabulary (client-safe).
 *
 * What may be stored, how big, and how each kind of file is labelled and
 * shown. The server applies the same rules the upload screen shows. */

export const MAX_FILE_BYTES = 50 * 1024 * 1024;   // Supabase Storage's default per-file limit
export const MAX_FILES_PER_BATCH = 20;

/* Every type is welcome except programs that run when opened. The library is
   private, but a file shared from it should never be able to install
   something on the computer that opens it. */
export const BLOCKED_EXTENSIONS = ['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'ps1', 'vbs', 'vbe', 'jse', 'wsf', 'hta', 'cpl', 'msc', 'jar', 'dll', 'sys', 'reg', 'lnk', 'apk', 'dmg', 'pkg', 'sh'];

export const KINDS = {
  pdf:   { label: 'PDF',          icon: '📕', ext: ['pdf'] },
  image: { label: 'Image',        icon: '🖼️', ext: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'heic', 'heif', 'tif', 'tiff', 'avif'] },
  word:  { label: 'Word',         icon: '📘', ext: ['doc', 'docx', 'odt', 'rtf', 'txt', 'md'] },
  sheet: { label: 'Spreadsheet',  icon: '📗', ext: ['xls', 'xlsx', 'ods', 'csv'] },
  slide: { label: 'Presentation', icon: '📙', ext: ['ppt', 'pptx', 'odp', 'key'] },
  archive: { label: 'Archive',    icon: '🗜️', ext: ['zip', 'rar', '7z', 'tar', 'gz'] },
  audio: { label: 'Audio',        icon: '🎵', ext: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'opus'] },
  video: { label: 'Video',        icon: '🎬', ext: ['mp4', 'mov', 'avi', 'mkv', 'webm', '3gp'] },
  other: { label: 'Other',        icon: '📄', ext: [] },
};
export const KIND_KEYS = Object.keys(KINDS);

export const extOf = (name) => {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]{1,10})$/);
  return m ? m[1] : '';
};
export const kindOf = (ext) => KIND_KEYS.find(k => KINDS[k].ext.includes(String(ext || '').toLowerCase())) || 'other';
export const isBlocked = (name) => BLOCKED_EXTENSIONS.includes(extOf(name));
/** Types a browser can show inline in the preview. */
export const previewable = (ext) => ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'mp4', 'webm', 'mp3', 'wav', 'm4a', 'ogg', 'txt'].includes(String(ext || '').toLowerCase());

export function fmtBytes(n) {
  const b = Number(n) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB`;
  if (b < 1024 ** 3) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 ** 3).toFixed(2)} GB`;
}

/** "Annual Report 2025.pdf" → "Annual Report 2025" — the default title. */
export const titleFromName = (name) => String(name || '').replace(/\.[^.]{1,10}$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || 'Untitled';

/** A storage-safe download name that keeps the original extension. */
export function downloadName(title, ext) {
  const base = String(title || 'file').replace(/[^\p{L}\p{N} ._()-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';
  return ext && !base.toLowerCase().endsWith(`.${ext}`) ? `${base}.${ext}` : base;
}
