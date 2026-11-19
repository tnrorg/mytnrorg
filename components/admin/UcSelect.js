'use client';
import { useAreas } from './AreaSelect';

/* One Union Council, picked from the managed area list (Membership → Areas).
 * A picker rather than free text for the same reason the country roster uses
 * one: typed names arrive as "UC Mendi", "mendi", "Mendi UC", and the public
 * cards then show three spellings of one place. Falls back to a text box when
 * no areas are configured, and keeps an off-list value visible rather than
 * silently blanking it. */
export default function UcSelect({ value, onChange, className = 'input', autoFocus, placeholder = '— select a Union Council —' }) {
  const councils = useAreas();
  if (councils === null) return <div className={`${className} opacity-50`}>Loading…</div>;
  if (!councils.length) {
    return <input className={className} value={value || ''} autoFocus={autoFocus}
      placeholder="Union Council, e.g. Mendi" onChange={e => onChange(e.target.value)} />;
  }
  const names = councils.map(c => c.name);
  const offList = value && !names.includes(value);
  return (
    <select className={className} value={value || ''} autoFocus={autoFocus} onChange={e => onChange(e.target.value)}
      aria-label="Union Council">
      <option value="">{placeholder}</option>
      {offList && <option value={value}>{value} (not on the area list)</option>}
      {names.map(n => <option key={n} value={n}>{n}</option>)}
    </select>
  );
}
