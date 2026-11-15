'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2, Minimize2, Move } from 'lucide-react';

/* The Roundu GIS Atlas poster, zoomable and pannable.
 *
 * It is an IMAGE. Nothing here pretends otherwise: there are no clickable
 * polygons on it, because no verified boundary geometry exists for Roundu's
 * Union Councils in TNR's records, and drawing outlines over a raster by eye
 * would publish boundaries nobody has surveyed. Union Council selection lives
 * beside the map, in the key and the charts.
 *
 *   Drag / one finger      pan
 *   Pinch, Ctrl + wheel    zoom (plain wheel scrolls the page, as expected)
 *   + / − / 0, arrow keys  zoom, reset and pan from the keyboard
 *   Full screen            the browser's own full-screen mode; a fixed
 *                          overlay where that is unavailable (iPhone Safari)
 */

const MIN = 1, MAX = 6;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default function AtlasViewer({ src, alt, credit }) {
  const wrap = useRef(null);
  const frame = useRef(null);
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const [full, setFull] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const pointers = useRef(new Map());
  const pinch = useRef(null);

  // Keep the image inside the frame: no panning off into empty space.
  const bound = useCallback((v) => {
    const el = frame.current;
    if (!el) return v;
    const w = el.clientWidth, h = el.clientHeight;
    const mx = (w * (v.s - 1)) / 2, my = (h * (v.s - 1)) / 2;
    return { s: v.s, x: clamp(v.x, -mx, mx), y: clamp(v.y, -my, my) };
  }, []);

  // Zoom keeping the point under (cx, cy) fixed.
  const zoomAt = useCallback((factor, cx, cy) => {
    setView((v) => {
      const el = frame.current;
      const s = clamp(v.s * factor, MIN, MAX);
      if (!el) return { ...v, s };
      const r = el.getBoundingClientRect();
      const px = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2);
      const py = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
      const k = s / v.s;
      return bound({ s, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    });
  }, [bound]);

  const reset = () => setView({ s: 1, x: 0, y: 0 });

  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey || full || overlay)) return; // let the page scroll
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, full, overlay]);

  useEffect(() => {
    const onFs = () => { setFull(document.fullscreenElement === wrap.current); setView({ s: 1, x: 0, y: 0 }); };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    if (!overlay) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setOverlay(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [overlay]);

  const toggleFull = async () => {
    const el = wrap.current;
    if (document.fullscreenElement) { await document.exitFullscreen?.(); return; }
    if (overlay) { setOverlay(false); reset(); return; }
    if (el?.requestFullscreen) {
      try { await el.requestFullscreen(); return; } catch { /* fall through to the overlay */ }
    }
    setOverlay(true); reset();
  };

  const onDown = (e) => {
    frame.current?.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) };
    }
  };
  const onMove = (e) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.d > 0) zoomAt(d / pinch.current.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch.current.d = d;
      return;
    }
    if (pointers.current.size === 1) {
      setView((v) => (v.s > 1 ? bound({ ...v, x: v.x + cur.x - prev.x, y: v.y + cur.y - prev.y }) : v));
    }
  };
  const onUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const onKey = (e) => {
    const step = 40;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(1.25); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomAt(1 / 1.25); }
    else if (e.key === '0') { e.preventDefault(); reset(); }
    else if (e.key.startsWith('Arrow') && view.s > 1) {
      e.preventDefault();
      const dx = e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
      const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
      setView((v) => bound({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  };

  const big = full || overlay;
  const btn = 'grid place-items-center w-9 h-9 rounded-full bg-white/95 text-[#0A3D2C] shadow-md border border-[rgba(200,154,43,.4)] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C89A2B] disabled:opacity-40';

  return (
    <figure ref={wrap}
      className={`relative m-0 bg-[#0B1F18] ${overlay ? 'fixed inset-0 z-[1000]' : 'rounded-tnr-lg overflow-hidden'} ${full ? 'w-screen h-screen' : ''}`}>
      <div ref={frame} tabIndex={0} role="img" aria-label={`${alt}. Use plus and minus to zoom, arrow keys to move, 0 to reset.`}
        onKeyDown={onKey} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onDoubleClick={(e) => zoomAt(view.s >= MAX ? 1 / MAX : 2, e.clientX, e.clientY)}
        className={`relative overflow-hidden select-none outline-none focus-visible:ring-2 focus-visible:ring-[#C89A2B] ${big ? 'h-full w-full' : 'aspect-[4/3] sm:aspect-[16/10] w-full'}`}
        style={{ touchAction: view.s > 1 || big ? 'none' : 'pan-y', cursor: view.s > 1 ? 'grab' : 'zoom-in' }}>
        {!loaded && <div className="absolute inset-0 animate-pulse bg-[#12352A]" aria-hidden="true" />}
        {/* eslint-disable-next-line @next/next/no-img-element -- a poster can be any size; next/image would
            need fixed dimensions and would re-encode a document whose detail is the whole point */}
        <img src={src} alt="" draggable={false} loading="lazy" decoding="async" onLoad={() => setLoaded(true)}
          className="absolute inset-0 w-full h-full object-contain will-change-transform"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: pointers.current.size ? 'none' : 'transform .18s ease-out' }} />
      </div>

      <div className="absolute right-3 top-3 flex flex-col gap-2">
        <button type="button" className={btn} onClick={() => zoomAt(1.4)} disabled={view.s >= MAX} aria-label="Zoom in"><ZoomIn size={17} /></button>
        <button type="button" className={btn} onClick={() => zoomAt(1 / 1.4)} disabled={view.s <= MIN} aria-label="Zoom out"><ZoomOut size={17} /></button>
        <button type="button" className={btn} onClick={reset} disabled={view.s === 1} aria-label="Reset view"><RotateCcw size={16} /></button>
        <button type="button" className={btn} onClick={toggleFull} aria-label={big ? 'Exit full screen' : 'Full screen'}>
          {big ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>

      <figcaption className="absolute left-3 bottom-3 right-16 flex flex-wrap items-center gap-2 text-[11px] text-white/85">
        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1">
          <Move size={12} aria-hidden="true" /> Drag to pan · pinch or Ctrl + scroll to zoom
        </span>
        {credit && <span className="rounded-full bg-black/45 px-2.5 py-1">{credit}</span>}
      </figcaption>
    </figure>
  );
}
