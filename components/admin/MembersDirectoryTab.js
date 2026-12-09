'use client';
import { useEffect, useState } from 'react';
import { aGet, aPatch, aPost, aDel } from './adminApi';
import { ROLES, LEADERSHIP_ROLES, roleLabel } from '@/lib/membership/roles';
import { displayGender } from '@/lib/membership/options';
import Avatar from '@/components/ui/Avatar';
import { useAreas } from './AreaSelect';
import { exportExcel } from './exporters';
import { dedupeName } from '@/lib/membership/nameCase';
import PortalAccessPanel from './PortalAccessPanel';

/* Inline Union Council + village editor for one row.
 *
 * Kept separate so its draft state lives and dies with the row being edited —
 * held in the table it would leak between members, and the second correction
 * would start from the first member's answer.
 *
 * Reads the SAME managed Areas list the public application form uses, so a
 * correction cannot introduce yet another spelling of a village that already
 * exists under a slightly different name.
 */
function AreaEditor({ m, onSave, onCancel }) {
  const councils = useAreas();
  const [council, setCouncil] = useState(m.union_council || '');
  const [village, setVillage] = useState(m.village || '');

  if (councils === null) return <span className="text-[11px] text-tnr-cream/40">Loading areas…</span>;

  const names = councils.map(c => c.name);
  const villages = councils.find(c => c.name === council)?.villages || [];
  // A value that is not on the managed list is offered as an extra option and
  // labelled, rather than vanishing and silently blanking the field on save.
  const strayCouncil = council && !names.includes(council);
  const strayVillage = village && !villages.includes(village);

  const sel = 'w-full rounded-lg border border-tnr-line bg-black/30 px-2 py-1 text-xs text-tnr-cream';

  return (
    <div className="space-y-1.5 min-w-[190px]">
      <select className={sel} value={council}
        onChange={e => { setCouncil(e.target.value); setVillage(''); }}>
        <option value="">— Union Council —</option>
        {names.map(n => <option key={n} value={n}>{n}</option>)}
        {strayCouncil && <option value={council}>{council} (not on the list)</option>}
      </select>

      <select className={sel} value={village} disabled={!council}
        onChange={e => setVillage(e.target.value)}>
        <option value="">{council ? '— Village —' : 'Pick a council first'}</option>
        {villages.map(n => <option key={n} value={n}>{n}</option>)}
        {strayVillage && <option value={village}>{village} (not on the list)</option>}
      </select>

      <div className="flex gap-2 pt-0.5">
        <button className="text-[11px] font-semibold text-tnr-goldLight hover:underline"
          onClick={() => onSave({ union_council: council, village })}>Save</button>
        <button className="text-[11px] text-tnr-cream/40 hover:text-tnr-cream/70"
          onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

const TONE = {
  active: 'bg-green-500/15 text-green-300 border-green-500/30',
  approved: 'bg-green-500/15 text-green-300 border-green-500/30',
  suspended: 'bg-red-500/15 text-red-300 border-red-500/30',
  inactive: 'bg-gray-500/15 text-gray-300 border-gray-500/30',
  expired: 'bg-gray-500/15 text-gray-300 border-gray-500/30',
};

/* Correct a member's name and sign-in email.
 *
 * Separate from the password action below, deliberately. Fixing a misspelled
 * name is routine housekeeping; resetting someone's credentials is not, and
 * putting the two in one form is how a password gets reset by somebody who
 * only meant to add a missing middle name.
 *
 * The email here IS the sign-in identifier, which the hint says plainly —
 * an admin correcting a typo should know they are changing how that person
 * logs in, not just what the directory displays. */
/* The last name repeated at the end of the first name ("Syeda Abida Batool" +
   "Batool") is the usual cause of a doubled name; this proposes the first name
   without it. Returns null when there is nothing to fix. */
function repeatFix(first, last) {
  const f = String(first || '').trim().split(/\s+/).filter(Boolean);
  const l = String(last || '').trim().split(/\s+/).filter(Boolean);
  if (!l.length || f.length <= l.length) {
    const d = dedupeName(first);
    return d !== String(first || '').trim() ? d : null;
  }
  const tail = f.slice(-l.length).join(' ').toLowerCase();
  if (tail === l.join(' ').toLowerCase()) return f.slice(0, -l.length).join(' ');
  const d = dedupeName(first);
  return d !== String(first || '').trim() ? d : null;
}

function IdentityEditor({ m, onSave, onCancel }) {
  const [first, setFirst] = useState(m.first_name ?? m.full_name ?? '');
  const [last, setLast] = useState(m.last_name ?? '');
  const [email, setEmail] = useState(m.email || '');
  const inp = 'rounded-lg bg-white/5 border border-white/10 px-2 py-1.5 text-sm text-tnr-cream outline-none focus:border-tnr-gold w-full';

  const changed = first.trim() !== (m.first_name ?? m.full_name ?? '') || last.trim() !== (m.last_name ?? '')
    || email.trim() !== (m.email || '');
  const fix = repeatFix(first, last);
  const preview = [first.trim(), last.trim()].filter(Boolean).join(' ');

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-white/10 bg-black/20 p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[11px] font-semibold text-tnr-cream/50">First name</span>
          <input className={inp} value={first} onChange={e => setFirst(e.target.value)} aria-label="First name" />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-tnr-cream/50">Last name</span>
          <input className={inp} value={last} onChange={e => setLast(e.target.value)} aria-label="Last name" />
        </label>
      </div>
      <p className="text-[11px] text-tnr-cream/50">Shown as: <b className="text-tnr-cream">{preview || '—'}</b></p>
      {fix !== null && (
        <button type="button" className="text-[12px] text-tnr-goldLight hover:underline"
          onClick={() => setFirst(fix)}>
          Name repeats a word — use “{[fix, last.trim()].filter(Boolean).join(' ')}”
        </button>
      )}
      <label className="block">
        <span className="text-[11px] font-semibold text-tnr-cream/50">
          Email — this is what they sign in with
        </span>
        <input className={inp} type="email" value={email} autoCapitalize="off" spellCheck="false"
          onChange={e => setEmail(e.target.value)} />
      </label>
      <div className="flex gap-2 pt-1">
        <button className="btn-green text-sm" disabled={!changed}
          onClick={() => onSave({ first_name: first.trim(), last_name: last.trim(), email: email.trim() })}>Save</button>
        <button className="btn-ghost text-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

export default function MembersDirectoryTab({ toast }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [areaId, setAreaId] = useState(null);   // member whose area is being edited
  const [idId, setIdId] = useState(null);       // member whose name/email is being edited
  const [isSuper, setIsSuper] = useState(false); // name/email edits are super-admin only
  useEffect(() => { aGet('/api/admin/me').then(r => setIsSuper(!!r?.is_super)).catch(() => {}); }, []);

  const load = () => {
    const q = new URLSearchParams({ status, search });
    // The error was previously discarded, so a failed request rendered as
    // "No members yet" — identical to a genuinely empty list.
    setLoading(true);
    aGet('/api/admin/membership/members?' + q)
      .then(r => {
        setLoading(false);
        if (r?.ok) { setRows(r.members || []); setErr(''); }
        else { setErr(r?.detail || r?.message || 'Could not load members.'); setRows([]); }
      })
      .catch(e => { setLoading(false); setErr(e.message || 'Request failed.'); setRows([]); });
  };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t);
    /* eslint-disable-next-line */ }, [status, search]);

  async function change(m, patch, confirmText) {
    if (confirmText && !confirm(confirmText)) return;
    if (patch.status && ['suspended', 'inactive', 'expired'].includes(patch.status)) {
      const reason = prompt(`Reason for setting this member to ${patch.status} (shown to the member):`);
      if (!reason || !reason.trim()) return;
      patch.reason = reason.trim();
    }
    const r = await aPatch('/api/admin/membership/members/' + m.id, patch);
    if (!r.ok) return toast?.(r.message || 'Failed', 'err');
    toast?.('Member updated', 'ok'); load();
  }

  /* Set a member's password directly.
   *
   * Deliberately NOT part of the identity form: this is destructive in a way
   * a name correction is not. It ends every session that member has open —
   * including their own, on their own phone — and it invalidates any reset
   * link already sitting in their inbox.
   *
   * Two confirmations, and the second one restates the consequence rather
   * than asking "are you sure": a prompt nobody reads is not a safeguard.
   *
   * The typed password is handed straight to the request and never put in
   * component state, so it does not sit in memory, in React DevTools, or in
   * anything a later render could echo back onto the screen. */
  async function setPassword(m) {
    if (!confirm(
      `Set a new password for ${m.full_name} (${m.membership_id})?\n\n`
      + 'They will be signed out on every device, and any reset link already '
      + 'sent to them will stop working.')) return;

    const pw = prompt(
      `New password for ${m.full_name}.\n\n`
      + 'At least 8 characters. Tell it to them over a channel you trust, and '
      + 'ask them to change it from My Settings once they are in.');
    if (pw === null) return;                       // cancelled
    if (pw.length < 8) return toast?.('Use at least 8 characters.', 'err');

    const r = await aPatch('/api/admin/membership/members/' + m.id, { new_password: pw });
    if (!r.ok) return toast?.(r.message || 'Could not set the password', 'err');
    toast?.(`Password set for ${m.full_name}. They are now signed out everywhere.`, 'ok');
    load();
  }

  /* Set or clear a member's directory photo.
   *
   * This is the only route to `membership_members.photo_url` an admin has.
   * The Leadership tab's photo field writes a different table entirely, so
   * updating there leaves the member's card showing whatever they originally
   * applied with — which is exactly the confusion this closes.
   *
   * Checked here as well as on the server so the person gets an instant answer
   * instead of waiting for a 4 MB upload to be rejected. */
  async function uploadPhoto(m, file) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type))
      return toast?.('Photo must be a JPG, PNG or WEBP image.', 'err');
    if (file.size > 4 * 1024 * 1024)
      return toast?.('Photo must be smaller than 4 MB.', 'err');

    let dataUrl;
    try {
      dataUrl = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = () => rej(new Error('read failed'));
        fr.readAsDataURL(file);
      });
    } catch {
      return toast?.('Could not read that file.', 'err');
    }

    toast?.('Uploading…', 'ok');
    const r = await aPatch('/api/admin/membership/members/' + m.id, { photo_data: dataUrl });
    if (!r.ok) return toast?.(r.message || 'Upload failed.', 'err');
    toast?.(`Photo updated for ${m.full_name}`, 'ok');
    load();
  }

  async function removePhoto(m) {
    if (!confirm(`Remove ${m.full_name}'s photo?\n\n` +
      `Their directory card and membership card will show the placeholder icon instead.`)) return;
    const r = await aPatch('/api/admin/membership/members/' + m.id, { photo_url: null });
    if (!r.ok) return toast?.(r.message || 'Could not remove the photo.', 'err');
    toast?.('Photo removed', 'ok');
    load();
  }

  /* Correct a member's Union Council and village.
   *
   * The API has accepted these two fields all along, but nothing in this table
   * offered a way to set them — village was printed as plain text and Union
   * Council was not shown at all. So a member who typed "Mendi" instead of
   * picking "UC MENDI" could only be fixed by editing the database by hand,
   * and meanwhile they show up as a council of one in the public directory.
   *
   * Dropdowns come from the managed Areas list, so a correction cannot invent
   * a third spelling while fixing the second.
   */
  async function saveArea(m, patch) {
    const next = { union_council: m.union_council || '', village: m.village || '', ...patch };
    const r = await aPatch('/api/admin/membership/members/' + m.id, next);
    if (!r.ok) return toast?.(r.message || 'Could not update the area.', 'err');
    toast?.(`${m.full_name} → ${next.union_council || '—'}`, 'ok');
    setAreaId(null);
    load();
  }

  /** Change a member's type.
   *  Promoting to Advisory or CEC publishes a public leadership profile, so
   *  that direction asks for confirmation; demoting does not need a prompt. */
  /* Name and sign-in email. The endpoint rejects a duplicate email with a
     message naming the member who already has it, so that is surfaced as-is
     rather than flattened to "failed". */
  async function saveIdentity(m, patch) {
    const r = await aPatch('/api/admin/membership/members/' + m.id, patch);
    if (!r.ok) return toast?.(r.message || 'Could not save', 'err');
    setIdId(null);
    toast?.(r.updated ? 'Member updated' : 'Nothing changed', 'ok');
    load();
  }

  async function changeRole(m, role) {
    if (role === (m.role || 'general')) return;
    if (LEADERSHIP_ROLES.includes(role) && !confirm(
      `Grant ${roleLabel(role)} to ${m.full_name}?\n\n` +
      `This publishes a public leadership profile and lists them among TNR's ` +
      `office bearers. Only do this if they actually hold the position.`)) return;
    const r = await aPatch('/api/admin/membership/members/' + m.id, { role });
    if (!r.ok) return toast?.(r.message || 'Could not change the membership type.', 'err');
    toast?.(`${m.full_name} → ${roleLabel(role)}`, 'ok');
    load();
  }

  /** Permanent deletion. The Membership ID must be typed to confirm, because
   *  this cannot be undone and cascades to every record the member owns. */
  async function remove(m) {
    const typed = prompt(
      `PERMANENTLY DELETE ${m.full_name}?\n\n` +
      `This removes their membership, profile, CVs, certificates and all other records.\n` +
      `Their previous applications are deleted too, so ${m.email} can register again.\n\n` +
      `This cannot be undone.\n\n` +
      `Type the Membership ID to confirm: ${m.membership_id}`);
    if (!typed) return;
    if (typed.trim().toUpperCase() !== m.membership_id.toUpperCase())
      return toast?.('Membership ID did not match — nothing was deleted.', 'err');

    const reason = prompt('Reason for deletion (recorded in the audit log):') || '';
    const r = await aDel(`/api/admin/membership/members/${m.id}` +
      `?confirm=${encodeURIComponent(m.membership_id)}&reason=${encodeURIComponent(reason)}`);
    if (!r?.ok) return toast?.(r?.message || 'Could not delete the member.', 'err');
    toast?.(r.message || 'Member deleted', 'ok');
    load();
  }

  async function resend(m) {
    const r = await aPost(`/api/admin/membership/members/${m.id}/resend-invite`, {});
    toast?.(r.ok ? 'Invitation sent' : (r.message || 'Failed'), r.ok ? 'ok' : 'err');
  }

  return (
    <div className="space-y-4">
      <PortalAccessPanel toast={toast} />
      <div className="flex items-start gap-3 flex-wrap">
        <div className="flex-1 min-w-[220px]">
          <h2 className="text-xl font-bold text-tnr-cream">Members</h2>
          <p className="text-sm text-tnr-cream/50 mt-1">
            Approved members. Suspending a member blocks portal access and removes them from the public directory.
          </p>
        </div>
        <button className="btn-ghost !py-2 text-sm"
          onClick={() => exportExcel(rows.map(m => ({
            'Membership ID': m.membership_id, Name: m.full_name, Email: m.email, Mobile: m.mobile,
            Gender: displayGender(m), Village: m.village, 'Union Council': m.union_council,
            City: m.current_city, 'State / Province': m.current_state_province,
            Country: m.current_country, Organisation: m.organization_name,
            Profession: m.profession === 'Other' ? (m.profession_other || 'Other') : m.profession,
            Education: m.education_level, Position: m.current_position,
            Status: m.status, Public: m.public_visible === false ? 'No' : 'Yes',
            Approved: m.approved_at ? new Date(m.approved_at).toLocaleDateString('en-GB') : '',
          })), 'Members', 'tnr-membership.xlsx')}>⬇ Export Excel</button>
      </div>

      {err && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {err}
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        <input className="input max-w-xs" placeholder="Search name / email / ID / village"
          value={search} onChange={e => setSearch(e.target.value)} />
        <div className="flex flex-wrap gap-1.5">
          {[['', 'All'], ['active', 'Active'], ['suspended', 'Suspended'], ['inactive', 'Inactive'], ['expired', 'Expired']].map(([k, l]) => (
            <button key={k || 'all'} onClick={() => setStatus(k)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition ${status === k
                ? 'bg-tnr-gold text-tnr-black border-tnr-gold font-semibold'
                : 'border-tnr-line text-tnr-cream/60 hover:bg-white/5'}`}>{l}</button>
          ))}
        </div>
        <span className="ml-auto text-xs text-tnr-cream/40">{rows.length} member(s)</span>
      </div>

      <div className="rounded-2xl border border-tnr-line overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-tnr-cream/50 border-b border-tnr-line">
              <th className="px-3 py-2.5">Membership ID</th><th className="px-3 py-2.5">Name</th>
              <th className="px-3 py-2.5">Email</th><th className="px-3 py-2.5">Area</th>
              <th className="px-3 py-2.5">Photo</th>
              <th className="px-3 py-2.5">Membership Type</th>
              <th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Public</th>
              <th className="px-3 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(m => (
              <tr key={m.id} className="border-t border-tnr-line/40 hover:bg-white/5">
                <td className="px-3 py-2 font-mono text-xs text-tnr-gold/90 whitespace-nowrap">{m.membership_id}</td>
                {/* Name and email open ONE editor spanning both columns —
                    they are a single identity, and correcting a married name
                    usually comes with a new address. */}
                <td className="px-3 py-2 font-medium text-tnr-cream align-top" colSpan={idId === m.id ? 2 : 1}>
                  {idId === m.id && isSuper ? (
                    <IdentityEditor m={m} onSave={(patch) => saveIdentity(m, patch)}
                      onCancel={() => setIdId(null)} />
                  ) : !isSuper ? (
                    <span className="block">{m.full_name}</span>
                  ) : (
                    <button onClick={() => setIdId(m.id)} title="Edit name or sign-in email"
                      className="text-left hover:text-tnr-gold group">
                      <span className="block">{m.full_name}</span>
                      {dedupeName(m.full_name) !== String(m.full_name || '').trim() && (
                        <span className="block text-[11px] font-semibold text-amber-400">⚠ name repeats a word — click to fix</span>
                      )}
                      <span className="block text-[11px] text-tnr-cream/40 group-hover:text-tnr-goldLight">
                        edit name / email
                      </span>
                    </button>
                  )}
                </td>
                {idId !== m.id && (
                  <td className="px-3 py-2 text-tnr-cream/70 align-top">
                    <span className="block">{m.email}</span>
                    <button onClick={() => setPassword(m)}
                      title="Set a new password for this member"
                      className="text-[11px] text-tnr-cream/40 hover:text-red-300">
                      set password
                    </button>
                  </td>
                )}
                {/* Area — editable. Shows Union Council and village together,
                    because a village only means anything inside its council. */}
                <td className="px-3 py-2 text-tnr-cream/70 align-top">
                  {areaId === m.id ? (
                    <AreaEditor m={m} onSave={(patch) => saveArea(m, patch)}
                      onCancel={() => setAreaId(null)} />
                  ) : (
                    <button onClick={() => setAreaId(m.id)}
                      title="Change Union Council or village"
                      className="text-left hover:text-tnr-cream group">
                      <span className="block">{m.village || '—'}</span>
                      <span className="block text-[11px] text-tnr-cream/40 group-hover:text-tnr-goldLight">
                        {m.union_council || 'No Union Council'} · edit
                      </span>
                    </button>
                  )}
                </td>

                {/* Photo. Shows what the PUBLIC directory shows, so an admin
                    can see at a glance which members are on a placeholder. */}
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Avatar src={m.photo_url} gender={m.gender} name={m.full_name}
                      className="w-9 h-9 shrink-0" />
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[11px] text-tnr-goldLight hover:underline cursor-pointer">
                        {m.photo_url ? 'Replace' : 'Upload'}
                        <input type="file" accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={e => { uploadPhoto(m, e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                      {m.photo_url && (
                        <button onClick={() => removePhoto(m)}
                          className="text-[11px] text-red-400 hover:underline text-left">Remove</button>
                      )}
                    </div>
                  </div>
                </td>

                {/* Membership type, editable in place.
                    Advisory and CEC publish a public leadership profile, so
                    changing this is what corrects someone who was approved
                    into a role they do not hold. */}
                <td className="px-3 py-2">
                  <select value={m.role || 'general'}
                    onChange={e => changeRole(m, e.target.value)}
                    className={`rounded-lg border bg-black/30 px-2 py-1 text-xs
                      ${LEADERSHIP_ROLES.includes(m.role)
                        ? 'border-tnr-gold text-tnr-gold font-semibold'
                        : 'border-tnr-line text-tnr-cream/70'}`}>
                    {ROLES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
                  </select>
                </td>

                <td className="px-3 py-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${TONE[m.status] || ''}`}>
                    {m.status}</span></td>
                <td className="px-3 py-2">
                  {/* Members are public by default. This is the override for
                      the rare case where someone must be taken off the public
                      site — a safety concern, a family request. */}
                  <button onClick={() => change(m, { public_visible: m.public_visible === false })}
                    title={m.public_visible === false
                      ? 'Hidden from the public site — click to show'
                      : 'Listed publicly — click to hide'}
                    className={`text-xs ${m.public_visible === false ? 'text-tnr-cream/40' : 'text-green-400'}`}>
                    {m.public_visible === false ? 'Hidden' : 'Visible'}</button></td>
                <td className="px-3 py-2 whitespace-nowrap text-xs">
                  {['active', 'approved'].includes(m.status)
                    ? <button onClick={() => change(m, { status: 'suspended' })} className="text-red-400 hover:underline mr-2">Suspend</button>
                    : <button onClick={() => change(m, { status: 'active' }, `Reactivate ${m.full_name}?`)} className="text-green-400 hover:underline mr-2">Reactivate</button>}
                  <button onClick={() => resend(m)} className="text-tnr-goldLight hover:underline mr-2">Resend Invite</button>
                  <button onClick={() => remove(m)} className="text-red-500 font-semibold hover:underline">Delete</button>
                </td>
              </tr>
            ))}
            {!rows.length && !err && <tr><td colSpan={9} className="px-3 py-10 text-center text-tnr-cream/40">
              {loading ? 'Loading members…'
                : status || search
                  ? 'No members match this filter.'
                  : 'No members yet. Approve an application to create the first member.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
