/* Home-page figures: automatic or entered by hand.
 *
 * The stats bar on the home page normally counts everything live from the
 * membership database. After the December 2026 database rebuild the member
 * records are incomplete for a while (profession, study status and so on were
 * not recoverable), so an admin can switch the bar to figures typed in by
 * hand, and switch it back to automatic once the data is up to date.
 *
 * Stored as one JSON value in membership_settings under HOME_STATS_KEY, so no
 * new table or migration is needed.
 *
 * A blank manual field falls back to the live figure for that tile, so an
 * admin can override two numbers and leave the other four automatic.
 */
export const HOME_STATS_KEY = 'home_stats_manual';

/** Tile key → label, in the order the bar shows them. */
export const HOME_STAT_FIELDS = [
  ['members', 'Active Members'],
  ['visits', 'Website Visitors'],
  ['professionals', 'Professionals'],
  ['students', 'Students'],
  ['unionCouncils', 'Union Councils'],
  ['areas', 'Villages / Areas'],
];

const MAX = 100000000;

/** Whatever was submitted or stored → { mode, values }. Never throws. */
export function cleanHomeStats(input) {
  let raw = input;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { raw = null; }
  }
  const src = raw && typeof raw === 'object' ? raw : {};
  const values = {};
  for (const [key] of HOME_STAT_FIELDS) {
    const v = src.values?.[key];
    if (v === '' || v === null || v === undefined) continue;
    const n = Math.floor(Number(v));
    if (Number.isFinite(n) && n >= 0 && n <= MAX) values[key] = n;
  }
  return { mode: src.mode === 'manual' ? 'manual' : 'auto', values };
}

/** Live figures + the stored setting → the figures the bar should show. */
export function applyHomeStats(live, setting) {
  const s = cleanHomeStats(setting);
  if (s.mode !== 'manual') return { ...live };
  return { ...live, ...s.values };
}
