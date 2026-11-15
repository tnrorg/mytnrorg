'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users, Landmark, Mountain, Gauge, MapPinned, FileDown, FileSpreadsheet, FileText, Image as ImageIcon,
  Info, ExternalLink, ArrowUpDown, X, Map as MapIcon, BookOpen, History, CheckCircle2, CircleSlash,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, PieChart, Pie, ReferenceLine, CartesianGrid,
} from 'recharts';
import { COLORS } from '@/lib/design/tokens';
import {
  derive, disclaimer, attribution, figureLabel, fmtInt, fmt1, CLASSIFICATIONS, DENSITY_CLASSES, densityClass, ucInfoHref, ucColor,
} from '@/lib/population';
import AtlasViewer from './AtlasViewer';

/* The Roundu Population dashboard.
 *
 * Everything shown comes from ONE published dataset (props.initial, rendered
 * on the server so the table and figures are in the HTML for search engines),
 * through derive() — the same function the reports and the admin preview use.
 *
 * Selecting a Union Council anywhere — the chips, the map key, a bar, a donut
 * slice, a table row — selects it everywhere, and opens its detail panel.
 *
 * Projection, not census: the label sits on the headline figures, the table
 * caption, the charts' tooltips and every download.
 */

const card = 'rounded-tnr-lg bg-white border border-[rgba(200,154,43,.35)] shadow-tnr-flat';
const H2 = ({ icon: Icon, children, id }) => (
  <h2 id={id} className="flex items-center gap-2.5 text-lg sm:text-xl font-extrabold scroll-mt-24" style={{ color: COLORS.green900 }}>
    {Icon && <Icon size={19} aria-hidden="true" style={{ color: COLORS.gold500 }} />}{children}
  </h2>
);
const GREEN = '#2F7D58', GOLD = '#C89A2B', INK = '#0A3D2C';
/* Every Union Council has its own colour (lib/population.js → ucColor), the
   same in every chart, the map key, the table and the detail panel. A
   selection keeps its colour and gains a dark outline; the others fade. */
const fade = (r, selected) => (selected && r.source_uc_name !== selected ? 0.28 : 1);
const outline = (r, selected) => (r.source_uc_name === selected ? INK : '#fff');

const METRICS = {
  population:  { label: 'Population',  key: 'population',    fmt: fmtInt, unit: '' },
  share:       { label: 'Share %',     key: 'share',         fmt: fmt1,   unit: '%' },
  density:     { label: 'Density',     key: 'density_shown', fmt: fmtInt, unit: ' /km²' },
  area:        { label: 'Area',        key: 'area_km2',      fmt: fmtInt, unit: ' km²' },
  settlements: { label: 'Settlements', key: 'settlements',   fmt: fmtInt, unit: '' },
};
const SORTS = {
  population: { label: 'Population', fn: (a, b) => b.population - a.population },
  density:    { label: 'Density',    fn: (a, b) => (b.density_shown ?? -1) - (a.density_shown ?? -1) },
  area:       { label: 'Area',       fn: (a, b) => (b.area_km2 ?? -1) - (a.area_km2 ?? -1) },
  name:       { label: 'Name (A–Z)', fn: (a, b) => a.source_uc_name.localeCompare(b.source_uc_name) },
};

/** A number that counts up when it comes into view.
 *
 * The real figure is what the server renders and what stays on screen until
 * the count starts, so a crawler, a reader without JavaScript, or a browser
 * whose observer never fires all see the correct number — never a zero. */
function Num({ value, format = fmtInt, prefix = '' }) {
  const [n, setN] = useState(value);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const target = Number(value) || 0;
    setN(target);
    if (!el || typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    const run = () => {
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / 1000);
        setN(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]);
  return <span ref={ref} className="tabular-nums">{prefix}{format(n)}</span>;
}

function Overview({ ds, totals }) {
  const items = [
    { icon: Users,     label: ds.classification === 'projection' ? 'Projected total population' : `${CLASSIFICATIONS[ds.classification]?.badge} population`, value: totals.population, big: true },
    { icon: Landmark,  label: 'Union Councils', value: totals.ucs },
    { icon: Mountain,  label: 'Total mapped area', value: totals.area_km2, suffix: ' km²' },
    { icon: Gauge,     label: 'Overall density', value: totals.density === null ? null : Math.round(totals.density), prefix: '≈ ', suffix: ' /km²' },
    { icon: MapPinned, label: 'Mapped settlements', value: totals.settlements },
  ];
  return (
    <section aria-labelledby="pop-overview">
      <h2 id="pop-overview" className="sr-only">Overview</h2>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {items.map(({ icon: Icon, label, value, prefix, suffix, big }) => (
          <div key={label} className={`${card} tnr-pop p-4 sm:p-5 ${big ? 'col-span-2 lg:col-span-1' : ''}`}>
            <Icon size={18} aria-hidden="true" style={{ color: COLORS.gold500 }} />
            <div className={`mt-2 font-extrabold leading-none ${big ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`} style={{ color: COLORS.green900 }}>
              {value === null || value === undefined ? '—' : <><Num value={value} prefix={prefix} />{suffix && <span className="text-base font-bold" style={{ color: COLORS.muted }}>{suffix}</span>}</>}
            </div>
            <div className="mt-2 text-[11px] font-bold uppercase tracking-wider" style={{ color: COLORS.muted }}>{label}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]" style={{ color: COLORS.muted }}>
        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 font-bold text-[11px] uppercase tracking-wider"
          style={{ background: 'rgba(200,154,43,.14)', color: COLORS.goldInk }}>
          {figureLabel(ds)}
        </span>
        <span>Reference year {ds.reference_year}</span>
        <span aria-hidden="true">·</span>
        <span>{attribution(ds)}</span>
      </p>
    </section>
  );
}

function UcPicker({ rows, selected, onSelect }) {
  return (
    <div role="group" aria-label="Choose a Union Council" className="flex flex-wrap gap-2">
      <button type="button" onClick={() => onSelect(null)} aria-pressed={!selected}
        className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-bold border transition ${!selected ? 'bg-[#0A3D2C] text-white border-[#0A3D2C]' : 'bg-white text-[#0A3D2C] border-[rgba(10,61,44,.18)] hover:border-[#C89A2B]'}`}>
        All Roundu
      </button>
      {rows.map(r => {
        const on = selected === r.source_uc_name;
        return (
          <button key={r.source_uc_name} type="button" onClick={() => onSelect(on ? null : r.source_uc_name)} aria-pressed={on}
            className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold border-2 transition text-[#0A3D2C] hover:shadow-sm"
            style={{ borderColor: on ? r.color : 'rgba(10,61,44,.14)', background: on ? `${r.color}1A` : '#fff' }}>
            <span className="w-2.5 h-2.5 rounded-full shrink-0" aria-hidden="true" style={{ background: r.color }} />
            {r.source_uc_name}
          </button>
        );
      })}
    </div>
  );
}

function UcDetail({ r, rank, of, ds, totals, onClose }) {
  if (!r) return null;
  const stats = [
    [figureLabel(ds), fmtInt(r.population)],
    ['Share of Roundu', `${fmt1(r.share)}%`],
    ['Mapped area', r.area_km2 === null ? '—' : `${fmtInt(r.area_km2)} km²`],
    ['Population density', r.density_shown === null ? '—' : `${fmtInt(r.density_shown)} people/km²`],
    ['Recorded settlements', r.settlements ?? '—'],
    ['Rank by population', `${rank} of ${of}`],
  ];
  const vsAvg = totals.density && r.density_shown !== null ? r.density_shown / totals.density : null;
  return (
    <div className={`${card} p-5 sm:p-6 border-t-[6px]`} aria-live="polite" style={{ borderColor: r.color, boxShadow: '0 18px 40px -24px rgba(10,61,44,.45)' }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em]" style={{ color: COLORS.goldInk }}>
            <span className="w-3 h-3 rounded-full" aria-hidden="true" style={{ background: r.color }} />Union Council
          </div>
          <h3 className="mt-1 text-2xl font-extrabold" style={{ color: COLORS.green900 }}>
            {r.source_uc_name}
            {r.name_local && <span lang="ur" dir="rtl" className="ml-2 text-xl font-bold" style={{ color: COLORS.green700 }}>{r.name_local}</span>}
          </h3>
          {r.uc_name && r.uc_name.replace(/^UC\s+/i, '').toLowerCase() !== r.source_uc_name.toLowerCase() && (
            <div className="text-[12px]" style={{ color: COLORS.muted }}>Listed by TNR as {r.uc_name}</div>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close Union Council details"
          className="grid place-items-center w-8 h-8 rounded-full hover:bg-[#F1F4F2]" style={{ color: COLORS.green900 }}><X size={16} /></button>
      </div>
      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-[#F8FAF8] px-3.5 py-3">
            <dt className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: COLORS.muted }}>{k}</dt>
            <dd className="mt-1 text-lg font-extrabold tabular-nums" style={{ color: COLORS.green900 }}>{v}</dd>
          </div>
        ))}
      </dl>
      {vsAvg !== null && (
        <p className="mt-3 text-[12.5px]" style={{ color: COLORS.charcoal }}>
          {vsAvg >= 1
            ? <>About <b>{fmt1(vsAvg)}×</b> Roundu’s overall density of ≈ {Math.round(totals.density)} people/km².</>
            : <>About <b>{Math.round(vsAvg * 100)}%</b> of Roundu’s overall density of ≈ {Math.round(totals.density)} people/km².</>}
        </p>
      )}
      <a href={ucInfoHref(r)} className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold underline-offset-4 hover:underline" style={{ color: COLORS.green700 }}>
        {r.source_uc_name} on TNR — villages, members and institutions <ExternalLink size={13} aria-hidden="true" />
      </a>
    </div>
  );
}

/* The key beside the map: one row per Union Council with its density class
   colour and a population symbol whose AREA is proportional to population. */
function MapKey({ rows, selected, onSelect, maxPop }) {
  return (
    <div className="space-y-4">
      <ul className="grid sm:grid-cols-2 lg:grid-cols-1 gap-1.5" aria-label="Union Councils on the map">
        {rows.map(r => {
          const on = selected === r.source_uc_name;
          const d = 10 + 26 * Math.sqrt(r.population / maxPop);
          return (
            <li key={r.source_uc_name}>
              <button type="button" onClick={() => onSelect(on ? null : r.source_uc_name)} aria-pressed={on}
                className="w-full flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-[#F1F4F2]"
                style={on ? { background: `${r.color}14`, boxShadow: `inset 0 0 0 1.5px ${r.color}` } : undefined}>
                <span className="grid place-items-center w-9 h-9 shrink-0" aria-hidden="true">
                  <span className="rounded-full" style={{ width: d, height: d, background: r.color, boxShadow: on ? `0 0 0 2px #fff, 0 0 0 4px ${INK}` : '0 0 0 1.5px #fff, 0 1px 3px rgba(0,0,0,.25)' }} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-bold truncate" style={{ color: COLORS.green900 }}>{r.source_uc_name}</span>
                  <span className="flex items-center gap-1.5 text-[11px] tabular-nums" style={{ color: COLORS.muted }}>
                    {fmtInt(r.population)} ·
                    <span className="inline-block w-2.5 h-2.5 rounded-sm border border-black/15" aria-hidden="true" style={{ background: densityClass(r.density_shown).color }} />
                    {fmtInt(r.density_shown)}/km²
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div>
        <div className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: COLORS.muted }}>Population density, people/km² (the atlas classes)</div>
        <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
          {DENSITY_CLASSES.map(c => (
            <li key={c.label} className="flex items-center gap-1.5 text-[11.5px]" style={{ color: COLORS.charcoal }}>
              <span className="w-3.5 h-3.5 rounded-sm border border-black/10" style={{ background: c.color }} aria-hidden="true" />{c.label}
            </li>
          ))}
        </ul>
        <div className="mt-2.5 text-[10.5px] font-bold uppercase tracking-wider" style={{ color: COLORS.muted }}>Projected population</div>
        <div className="mt-1.5 flex items-end gap-3 text-[11px]" style={{ color: COLORS.charcoal }} aria-hidden="true">
          {[0.25, 0.5, 1].map(f => {
            const d = 10 + 26 * Math.sqrt(f);
            return <span key={f} className="flex flex-col items-center gap-1"><span className="rounded-full border border-[rgba(10,61,44,.45)] bg-white" style={{ width: d, height: d }} />{fmtInt(Math.round((maxPop * f) / 100) * 100)}</span>;
          })}
        </div>
        <p className="sr-only">Symbol area is proportional to projected population.</p>
      </div>
    </div>
  );
}

const LAYERS = (ds) => [
  ['Union Council boundaries', !!ds.boundary_source, ds.boundary_source ? `From ${ds.boundary_source}` : 'No verified boundary geometry held — shown on the atlas image only'],
  ['Density choropleth', false, 'Needs verified boundaries — density is shown in the charts and the key instead'],
  ['Projected population symbols', true, 'In the key beside the map (sized by population)'],
  ['Settlement locations', false, 'No verified coordinates held — counts per UC are given in the table'],
  ['Indus River, roads, UC labels', !!ds.poster_url, ds.poster_url ? 'As drawn on the atlas map' : 'Appear with the atlas map once it is published'],
];

function ChartTip({ active, payload, ds, metric }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  const m = METRICS[metric];
  return (
    <div className="rounded-xl bg-white px-3 py-2 text-[12px] shadow-lg border border-[rgba(200,154,43,.4)]">
      <div className="flex items-center gap-1.5 font-extrabold" style={{ color: COLORS.green900 }}>
        <span className="w-2.5 h-2.5 rounded-full" aria-hidden="true" style={{ background: r.color }} />{r.source_uc_name}
      </div>
      <div className="tabular-nums" style={{ color: COLORS.charcoal }}>{m.label}: <b>{m.fmt(r[m.key])}{m.unit}</b></div>
      {metric === 'population' && <div style={{ color: COLORS.muted }}>{figureLabel(ds)}</div>}
    </div>
  );
}

export default function PopulationDashboard({ initial }) {
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState(null);
  const [metric, setMetric] = useState('population');
  const [sort, setSort] = useState('population');
  const [tableSort, setTableSort] = useState({ key: 'population', dir: -1 });
  const [busy, setBusy] = useState('');
  const [switching, setSwitching] = useState(false);

  const ds = data?.dataset;
  const { rows, totals } = useMemo(() => {
    const d = derive(data?.figures || []);
    return { ...d, rows: d.rows.map((r, i) => ({ ...r, color: ucColor(r, i) })) };
  }, [data]);
  const byPop = useMemo(() => [...rows].sort(SORTS.population.fn), [rows]);
  const sorted = useMemo(() => [...rows].sort(SORTS[sort].fn), [rows, sort]);
  const byDensity = useMemo(() => [...rows].sort(SORTS.density.fn), [rows]);
  const sel = rows.find(r => r.source_uc_name === selected) || null;
  const maxPop = Math.max(1, ...rows.map(r => r.population));

  const tableRows = useMemo(() => {
    const k = tableSort.key;
    return [...rows].sort((a, b) => {
      const va = k === 'name' ? a.source_uc_name : (a[k] ?? -Infinity);
      const vb = k === 'name' ? b.source_uc_name : (b[k] ?? -Infinity);
      return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * tableSort.dir;
    });
  }, [rows, tableSort]);

  if (!ds) {
    return (
      <div className={`${card} p-8 text-center`}>
        <h2 className="text-lg font-extrabold" style={{ color: COLORS.green900 }}>No population dataset is published yet</h2>
        <p className="mt-2 text-sm" style={{ color: COLORS.muted }}>Figures appear here once an administrator has reviewed and published them.</p>
      </div>
    );
  }

  const pick = (name) => setSelected(name);
  const switchTo = async (id) => {
    if (!id || id === ds.id) return;
    setSwitching(true);
    try {
      const j = await fetch(`/api/public/population?dataset=${encodeURIComponent(id)}`).then(r => r.json());
      if (j?.ok && j.dataset) { setData(j); setSelected(null); }
    } finally { setSwitching(false); }
  };
  const run = async (kind) => {
    setBusy(kind);
    try {
      const m = await import('./populationReports');
      if (kind === 'pdf') await m.pdfReport(ds, data.figures);
      if (kind === 'xlsx') await m.xlsxReport(ds, data.figures);
      if (kind === 'csv') m.csvReport(ds, data.figures);
    } finally { setBusy(''); }
  };

  const M = METRICS[metric];
  const barH = Math.max(280, sorted.length * 38);
  const sortBtn = (key, label, align = 'right') => (
    <th scope="col" className={`px-3 py-2.5 font-bold whitespace-nowrap ${align === 'left' ? 'text-left' : 'text-right'}`}
      aria-sort={tableSort.key === key ? (tableSort.dir < 0 ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1 hover:underline"
        onClick={() => setTableSort(s => ({ key, dir: s.key === key ? -s.dir : (key === 'name' ? 1 : -1) }))}>
        {label}<ArrowUpDown size={12} aria-hidden="true" />
      </button>
    </th>
  );

  return (
    <div className="space-y-8">
      {/* The statement, first and plain. */}
      <div role="note" className="rounded-tnr-lg px-5 py-4 text-[13px] leading-relaxed flex gap-3"
        style={{ background: 'rgba(200,154,43,.10)', color: '#5E470C' }}>
        <Info size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <b>{disclaimer(ds)}</b>{' '}
          {ds.classification === 'projection' && <>These are projections for {ds.reference_year} based on historical census data, published in the {ds.title}. They are estimates of how many people live in each Union Council, not a new count.</>}
        </div>
      </div>

      <Overview ds={ds} totals={totals} />

      {data.history?.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <History size={15} aria-hidden="true" style={{ color: COLORS.gold500 }} />
          <label htmlFor="pop-ds" className="font-bold" style={{ color: COLORS.green900 }}>Dataset</label>
          <select id="pop-ds" value={ds.id} onChange={e => switchTo(e.target.value)} disabled={switching}
            className="rounded-full border border-[rgba(10,61,44,.2)] bg-white px-3 py-1.5 text-[13px]">
            {data.history.map(h => (
              <option key={h.id} value={h.id}>{h.title} — {h.reference_year} {CLASSIFICATIONS[h.classification]?.label}{h.is_current ? ' (current)' : ''}</option>
            ))}
          </select>
          {!ds.is_current && <span className="rounded-full bg-[#F1F4F2] px-2.5 py-0.5 text-[11px] font-bold" style={{ color: COLORS.muted }}>Historical dataset</span>}
        </div>
      )}

      {/* ── Map ── */}
      <section aria-labelledby="pop-map" className="space-y-4">
        <H2 icon={MapIcon} id="pop-map">Roundu GIS Map</H2>
        <UcPicker rows={byPop} selected={selected} onSelect={pick} />
        <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
          <div className="space-y-3">
            {ds.poster_url ? (
              <AtlasViewer src={ds.poster_url} alt={`${ds.title} — map of Roundu's Union Councils`}
                credit={`${ds.title}${ds.prepared_by ? ` · ${ds.prepared_by}` : ''}`} />
            ) : (
              <div className={`${card} min-h-[260px] lg:min-h-[420px] grid place-items-center p-8 text-center`}
                style={{ background: 'linear-gradient(160deg,#F8FAF8,#EEF4F0)' }}>
                <div className="max-w-md">
                  <MapIcon size={34} className="mx-auto" aria-hidden="true" style={{ color: COLORS.gold500 }} />
                  <p className="mt-3 font-extrabold" style={{ color: COLORS.green900 }}>The atlas map will appear here</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: COLORS.muted }}>
                    The {ds.title} poster is published here once its use on the website has been authorised.
                    Until then, every figure from it is available in the key, charts and table on this page.
                  </p>
                </div>
              </div>
            )}
            <details className={`${card} px-4 py-3 text-[12.5px]`}>
              <summary className="cursor-pointer font-bold" style={{ color: COLORS.green900 }}>Map layers and what is not yet available</summary>
              <ul className="mt-2.5 space-y-1.5">
                {LAYERS(ds).map(([name, on, note]) => (
                  <li key={name} className="flex gap-2">
                    {on ? <CheckCircle2 size={15} className="shrink-0 mt-0.5" style={{ color: GREEN }} aria-label="Available" />
                        : <CircleSlash size={15} className="shrink-0 mt-0.5" style={{ color: COLORS.muted }} aria-label="Not available" />}
                    <span><b style={{ color: COLORS.green900 }}>{name}</b> — <span style={{ color: COLORS.muted }}>{note}</span></span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
          <div className={`${card} p-4`}>
            <MapKey rows={byPop} selected={selected} onSelect={pick} maxPop={maxPop} />
          </div>
        </div>
        {sel && <UcDetail r={sel} rank={byPop.indexOf(sel) + 1} of={rows.length} ds={ds} totals={totals} onClose={() => setSelected(null)} />}
      </section>

      {/* ── Comparison ── */}
      <section aria-labelledby="pop-compare" className="space-y-4">
        <H2 icon={Landmark} id="pop-compare">Union Council Comparison</H2>
        <div className="grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-5">
          <div className={`${card} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Measure" className="flex flex-wrap gap-1 rounded-full bg-[#F1F4F2] p-1">
                {Object.entries(METRICS).map(([k, m]) => (
                  <button key={k} role="tab" type="button" aria-selected={metric === k} onClick={() => setMetric(k)}
                    className={`rounded-full px-3 py-1 text-[12px] font-bold transition ${metric === k ? 'bg-white shadow text-[#0A3D2C]' : 'text-[#647169] hover:text-[#0A3D2C]'}`}>
                    {m.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[12px] font-bold" style={{ color: COLORS.green900 }}>
                Sort by
                <select value={sort} onChange={e => setSort(e.target.value)} className="rounded-full border border-[rgba(10,61,44,.2)] bg-white px-2.5 py-1 text-[12px] font-normal">
                  {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-4" style={{ height: barH }} aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 52, left: 8, bottom: 4 }}>
                  <CartesianGrid horizontal={false} stroke="#EEF2EF" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: COLORS.muted }} tickFormatter={v => M.fmt(v)} />
                  <YAxis type="category" dataKey="source_uc_name" width={118} tick={{ fontSize: 12, fill: COLORS.green900, fontWeight: 700 }} />
                  <Tooltip cursor={{ fill: 'rgba(200,154,43,.08)' }} content={<ChartTip ds={ds} metric={metric} />} />
                  <Bar dataKey={M.key} radius={[0, 6, 6, 0]} onClick={(p) => pick(p?.source_uc_name === selected ? null : p?.source_uc_name)}
                    label={{ position: 'right', fontSize: 11, fill: COLORS.charcoal, formatter: v => `${M.fmt(v)}${metric === 'share' ? '%' : ''}` }}
                    isAnimationActive>
                    {sorted.map(r => (
                      <Cell key={r.source_uc_name} cursor="pointer" fill={r.color} fillOpacity={fade(r, selected)}
                        stroke={outline(r, selected)} strokeWidth={r.source_uc_name === selected ? 2 : 1} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[11.5px]" style={{ color: COLORS.muted }}>
              {metric === 'population' && <>{figureLabel(ds)} by Union Council.</>}
              {metric === 'share' && <>Each Union Council’s share of Roundu’s {ds.classification === 'projection' ? 'projected ' : ''}population, as printed in the source.</>}
              {metric === 'density' && <>People per km² of mapped Union Council area.</>}
              {metric === 'area' && <>Mapped area of each Union Council, km².</>}
              {metric === 'settlements' && <>Settlements recorded on the atlas map for each Union Council.</>}
              {' '}Select a bar to open its details.
            </p>
          </div>

          <div className={`${card} p-4 sm:p-5`}>
            <div className="text-[13px] font-extrabold" style={{ color: COLORS.green900 }}>Share of {ds.classification === 'projection' ? 'projected ' : ''}population</div>
            <div className="relative mt-2 h-[280px]" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byPop} dataKey="population" nameKey="source_uc_name" innerRadius="58%" outerRadius="86%" paddingAngle={1.5}
                    onClick={(p) => pick(p?.source_uc_name === selected ? null : p?.source_uc_name)} isAnimationActive stroke="#fff">
                    {byPop.map(r => (
                      <Cell key={r.source_uc_name} cursor="pointer" fill={r.color} fillOpacity={fade(r, selected)}
                        stroke={outline(r, selected)} strokeWidth={r.source_uc_name === selected ? 2.5 : 1.5} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTip ds={ds} metric="share" />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="text-xl font-extrabold tabular-nums" style={{ color: COLORS.green900 }}>
                    {sel ? `${fmt1(sel.share)}%` : fmtInt(totals.population)}
                  </div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: COLORS.muted }}>
                    {sel ? sel.source_uc_name : 'Total'}
                  </div>
                </div>
              </div>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px]">
              {byPop.map(r => (
                <li key={r.source_uc_name}>
                  <button type="button" onClick={() => pick(r.source_uc_name === selected ? null : r.source_uc_name)}
                    className="flex w-full items-center gap-1.5 text-left hover:underline" aria-pressed={r.source_uc_name === selected}>
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" aria-hidden="true"
                      style={{ background: r.color, opacity: fade(r, selected) }} />
                    <span className="truncate" style={{ color: COLORS.charcoal }}>{r.source_uc_name}</span>
                    <span className="ml-auto tabular-nums" style={{ color: COLORS.muted }}>{fmt1(r.share)}%</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Density ── */}
      <section aria-labelledby="pop-density" className="space-y-4">
        <H2 icon={Gauge} id="pop-density">Population Density Analysis</H2>
        <div className="grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-5">
          <div className={`${card} p-4 sm:p-5`}>
            <div style={{ height: Math.max(280, byDensity.length * 38) }} aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDensity} layout="vertical" margin={{ top: 18, right: 52, left: 8, bottom: 4 }}>
                  <CartesianGrid horizontal={false} stroke="#EEF2EF" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: COLORS.muted }} />
                  <YAxis type="category" dataKey="source_uc_name" width={118} tick={{ fontSize: 12, fill: COLORS.green900, fontWeight: 700 }} />
                  <Tooltip cursor={{ fill: 'rgba(200,154,43,.08)' }} content={<ChartTip ds={ds} metric="density" />} />
                  {totals.density && (
                    <ReferenceLine x={totals.density} stroke={GOLD} strokeDasharray="4 4"
                      label={{ value: `Roundu ≈ ${Math.round(totals.density)}`, position: 'top', fontSize: 11, fill: COLORS.goldInk, fontWeight: 700 }} />
                  )}
                  <Bar dataKey="density_shown" radius={[0, 6, 6, 0]} onClick={(p) => pick(p?.source_uc_name === selected ? null : p?.source_uc_name)}
                    label={{ position: 'right', fontSize: 11, fill: COLORS.charcoal }}>
                    {byDensity.map(r => (
                      <Cell key={r.source_uc_name} cursor="pointer" fill={r.color} fillOpacity={fade(r, selected)}
                        stroke={outline(r, selected)} strokeWidth={r.source_uc_name === selected ? 2 : 1} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className={`${card} p-5 text-[13px] leading-relaxed space-y-3`} style={{ color: COLORS.charcoal }}>
            <p>
              <b style={{ color: COLORS.green900 }}>{byDensity[0]?.source_uc_name}</b> is the most densely settled Union Council at about{' '}
              <b>{fmtInt(byDensity[0]?.density_shown)}</b> people per km²; <b style={{ color: COLORS.green900 }}>{byDensity.at(-1)?.source_uc_name}</b>{' '}
              the least, at about <b>{fmtInt(byDensity.at(-1)?.density_shown)}</b>. Across Roundu the figure is about <b>{Math.round(totals.density || 0)}</b>.
            </p>
            <p>
              <b>How density is calculated.</b> It is the {ds.classification === 'projection' ? 'projected ' : ''}population of a Union Council divided by its mapped area.
              It describes the Union Council as a whole — mountains, pasture and river valley included — and does not represent how
              closely people live within individual settlements.
            </p>
            <ul className="space-y-1">
              {DENSITY_CLASSES.map(c => {
                const inClass = byDensity.filter(r => densityClass(r.density_shown) === c);
                return (
                  <li key={c.label} className="flex items-start gap-2 text-[12px]">
                    <span className="mt-0.5 w-3.5 h-3.5 shrink-0 rounded-sm border border-black/10" style={{ background: c.color }} aria-hidden="true" />
                    <span className="w-[118px] shrink-0">{c.label} people/km²</span>
                    <span className="flex flex-wrap gap-x-2.5 gap-y-0.5" style={{ color: COLORS.muted }}>
                      {inClass.length ? inClass.map(r => (
                        <span key={r.source_uc_name} className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full" aria-hidden="true" style={{ background: r.color }} />{r.source_uc_name}
                        </span>
                      )) : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Table: the figures as text, for everyone and every crawler ── */}
      <section aria-labelledby="pop-table" className="space-y-3">
        <H2 icon={FileText} id="pop-table">Population by Union Council</H2>
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-[13px] min-w-[640px]">
            <caption className="text-left px-4 pt-4 pb-2 text-[12px]" style={{ color: COLORS.muted }}>
              Roundu’s {rows.length} Union Councils — {disclaimer(ds)} {attribution(ds)}
            </caption>
            <thead>
              <tr className="border-y border-[#EEF2EF]" style={{ color: COLORS.green900 }}>
                {sortBtn('name', 'Union Council', 'left')}
                {sortBtn('population', `${ds.reference_year} ${CLASSIFICATIONS[ds.classification]?.badge || ''} Population`)}
                {sortBtn('share', 'Share')}
                {sortBtn('area_km2', 'Area (km²)')}
                {sortBtn('density_shown', 'People/km²')}
                {sortBtn('settlements', 'Settlements')}
              </tr>
            </thead>
            <tbody>
              {tableRows.map(r => {
                const on = r.source_uc_name === selected;
                return (
                  <tr key={r.source_uc_name} onClick={() => pick(on ? null : r.source_uc_name)}
                    className={`border-b border-[#F1F4F2] cursor-pointer ${on ? '' : 'hover:bg-[#F8FAF8]'}`}
                    style={on ? { background: `${r.color}14` } : undefined}>
                    <th scope="row" className="px-3 py-2.5 text-left font-bold" style={{ color: COLORS.green900, boxShadow: on ? `inset 4px 0 0 ${r.color}` : undefined }}>
                      <span className="inline-block w-3 h-3 rounded-sm mr-2 align-[-1px]" aria-hidden="true" style={{ background: r.color }} />
                      <button type="button" className="text-left hover:underline" aria-pressed={on}
                        onClick={(e) => { e.stopPropagation(); pick(on ? null : r.source_uc_name); }}>
                        {r.source_uc_name}
                      </button>
                      {r.name_local && <span lang="ur" dir="rtl" className="ml-2 font-normal" style={{ color: COLORS.muted }}>{r.name_local}</span>}
                    </th>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold">{fmtInt(r.population)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fmt1(r.share)}%</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fmtInt(r.area_km2)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <span className="inline-block w-2.5 h-2.5 rounded-sm border border-black/15 mr-1.5 align-[-1px]" aria-hidden="true"
                        title={`${densityClass(r.density_shown).label} people/km²`} style={{ background: densityClass(r.density_shown).color }} />
                      {fmtInt(r.density_shown)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{r.settlements ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="font-extrabold" style={{ color: COLORS.green900, background: 'rgba(200,154,43,.10)' }}>
                <th scope="row" className="px-3 py-3 text-left">Total</th>
                <td className="px-3 py-3 text-right tabular-nums">{fmtInt(totals.population)}</td>
                <td className="px-3 py-3 text-right tabular-nums">100%</td>
                <td className="px-3 py-3 text-right tabular-nums">{fmtInt(totals.area_km2)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{totals.density === null ? '—' : `≈ ${Math.round(totals.density)}`}</td>
                <td className="px-3 py-3 text-right tabular-nums">{totals.settlements ?? '—'}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="text-[11.5px]" style={{ color: COLORS.muted }}>
          Shares and densities are as printed in the source; shares are rounded to one decimal place and densities to whole people per km².
        </p>
      </section>

      {/* ── Source, methodology, downloads ── */}
      <section aria-labelledby="pop-source" className="grid lg:grid-cols-2 gap-5">
        <div className={`${card} p-5 sm:p-6 text-[13px] leading-relaxed`} style={{ color: COLORS.charcoal }}>
          <H2 icon={BookOpen} id="pop-source">Source & Methodology</H2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="font-bold" style={{ color: COLORS.muted }}>Dataset</dt><dd>{ds.title}</dd>
            <dt className="font-bold" style={{ color: COLORS.muted }}>Type</dt><dd>{CLASSIFICATIONS[ds.classification]?.long}</dd>
            <dt className="font-bold" style={{ color: COLORS.muted }}>Reference year</dt><dd>{ds.reference_year}</dd>
            {ds.prepared_by && <><dt className="font-bold" style={{ color: COLORS.muted }}>Prepared by</dt><dd>{ds.prepared_by}</dd></>}
            <dt className="font-bold" style={{ color: COLORS.muted }}>For</dt><dd>{ds.source_organization}</dd>
            {ds.prepared_on && <><dt className="font-bold" style={{ color: COLORS.muted }}>Date</dt><dd>{new Date(`${String(ds.prepared_on).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</dd></>}
          </dl>
          <p className="mt-3">{ds.methodology}</p>
          {ds.notes && <p className="mt-2" style={{ color: COLORS.muted }}>{ds.notes}</p>}
          {ds.documents?.length > 0 && (
            <ul className="mt-3 space-y-1">
              {ds.documents.map(d => (
                <li key={d.url}><a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold hover:underline" style={{ color: COLORS.green700 }}>
                  {d.label} <ExternalLink size={12} aria-hidden="true" /></a></li>
              ))}
            </ul>
          )}
        </div>
        <div className={`${card} p-5 sm:p-6`}>
          <H2 icon={FileDown}>Download the Figures</H2>
          <p className="mt-2 text-[12.5px]" style={{ color: COLORS.muted }}>
            Every download states “{disclaimer(ds)}” and carries the source attribution and reference date.
          </p>
          <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
            {[
              ['pdf', FileText, 'Population summary', 'PDF'],
              ['csv', FileDown, 'UC-wise table', 'CSV'],
              ['xlsx', FileSpreadsheet, 'Statistical report', 'Excel'],
            ].map(([k, Icon, label, fmtName]) => (
              <button key={k} type="button" onClick={() => run(k)} disabled={!!busy}
                className="tnr-pop flex items-center gap-3 rounded-xl border border-[rgba(10,61,44,.15)] bg-white px-4 py-3 text-left hover:border-[#C89A2B] disabled:opacity-60">
                <Icon size={20} aria-hidden="true" style={{ color: COLORS.green700 }} />
                <span className="flex-1">
                  <span className="block text-[13px] font-extrabold" style={{ color: COLORS.green900 }}>{label}</span>
                  <span className="block text-[11px]" style={{ color: COLORS.muted }}>{busy === k ? 'Preparing…' : fmtName}</span>
                </span>
              </button>
            ))}
            {ds.poster_url && (
              <a href={ds.poster_url} target="_blank" rel="noopener noreferrer"
                className="tnr-pop flex items-center gap-3 rounded-xl border border-[rgba(10,61,44,.15)] bg-white px-4 py-3 hover:border-[#C89A2B]">
                <ImageIcon size={20} aria-hidden="true" style={{ color: COLORS.green700 }} />
                <span className="flex-1">
                  <span className="block text-[13px] font-extrabold" style={{ color: COLORS.green900 }}>Original GIS poster</span>
                  <span className="block text-[11px]" style={{ color: COLORS.muted }}>{ds.prepared_by ? `© ${ds.prepared_by}` : 'Image'}</span>
                </span>
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
