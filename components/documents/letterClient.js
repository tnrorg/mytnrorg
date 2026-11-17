'use client';

/* Browser-side drawing of a TNR letter from the canonical layout.
 *
 * Used for the live preview while a letter is drafted, the preview of an
 * issued letter, and — only if the server stored no JPG — to draw the JPG
 * here from the same stored layout the PDF was made from. Imported lazily:
 * the font data is ~125 KB and only the documents screens need it. */

async function lib() {
  const [L, S] = await Promise.all([import('@/lib/documents/letterLayout'), import('@/lib/documents/renderSvg')]);
  return { ...L, ...S };
}

/** SVG markup for a layout. `images` are ordinary URLs (fine on screen). */
export async function layoutToSvg(layout, images) {
  const { renderSvg } = await lib();
  return renderSvg(layout, { images });
}

/** Lay out a model and return SVG markup, for the live draft preview. */
export async function modelToSvg(model, images, assetSizes) {
  const { layoutLetter, renderSvg } = await lib();
  const layout = layoutLetter(model, assetSizes);
  return { svg: renderSvg(layout, { images }), pages: layout.pages.length, bodySize: layout.bodySize };
}

async function toDataUrl(url) {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  const r = await fetch(url, { mode: 'cors', cache: 'force-cache' });
  if (!r.ok) throw new Error('Could not load an image for the JPG.');
  const blob = await r.blob();
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
}

/** Draw a stored layout to a JPG Blob (≈200 dpi), entirely in the browser. */
export async function layoutToJpg(layout, images) {
  const { renderSvg } = await lib();
  const data = {};
  for (const [k, v] of Object.entries(images || {})) data[k] = await toDataUrl(v);
  const W = 2339;
  const svg = renderSvg(layout, { images: data, widthPx: W });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not draw the letter.')); i.src = url; });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || W; c.height = img.naturalHeight || Math.round(W * 210 / 297);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
  } finally { URL.revokeObjectURL(url); }
}

/** Save a Blob under a file name. */
export function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
