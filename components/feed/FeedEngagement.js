'use client';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ThumbsUp, MessageCircle, Share2, Link2, Check, MessageSquareText, Flag, Pencil, Trash2,
  CornerDownRight, Send, X,
} from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import { useMemberSession } from '@/components/site/memberSession';
import { commentParagraphs, validateComment, withinEditWindow, timeAgo, COMMENT_MAX } from '@/lib/opinionComments';
import { useEngagement, update, read } from './engagementStore';

/* ── Like · Comment · Share, under every post in the feed ─────────────────────
 *
 * One component for every content type. Behind it are two backends that look
 * the same from here:
 *
 *   opinions     → their EXISTING endpoints (/api/public/opinions/like and
 *                  /comments), so a like or comment made in the feed is the
 *                  same row the article page shows, and vice versa.
 *   news, stories, opportunities
 *                → /api/member/engagement/like and /api/public/engagement/comments
 *
 * WHO CAN DO WHAT
 *   Anyone        sees the counts and reads the comments, and can share.
 *   Members       like, comment, reply, edit their own comment (briefly),
 *                 delete their own comment, and report anyone else's.
 *   Opinion writer can also remove comments on their own piece (as before).
 *   Moderators    hide comments from the admin panel — not from here.
 * Every rule is enforced by the server; the buttons only reflect it.
 */

const auth = () => { try { const t = localStorage.getItem('tnr_member_token'); return t ? { Authorization: `Bearer ${t}` } : {}; } catch { return {}; } };
const call = async (url, method = 'GET', body) => {
  try {
    const r = await fetch(url, {
      method, cache: 'no-store',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...auth() },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => null);
    return j || { ok: false, message: `The server returned ${r.status}.` };
  } catch {
    return { ok: false, message: 'Could not reach the server. Check your connection.' };
  }
};

/** The two backends, behind one shape. */
function backendFor(ref) {
  if (ref.type === 'opinion') {
    const slug = encodeURIComponent(ref.slug);
    return {
      source: 'opinion',
      like: (liked) => call('/api/public/opinions/like', 'POST', { slug: ref.slug, liked }),
      list: () => call(`/api/public/opinions/comments?slug=${slug}`),
      post: (body, parent_id) => call('/api/public/opinions/comments', 'POST', { slug: ref.slug, body, parent_id }),
      edit: (id, body) => call('/api/public/opinions/comments', 'PATCH', { id, body }),
      remove: (id) => call(`/api/public/opinions/comments?id=${encodeURIComponent(id)}`, 'DELETE'),
    };
  }
  const q = `type=${ref.type}&id=${encodeURIComponent(ref.id)}`;
  return {
    source: 'feed',
    like: (liked) => call('/api/member/engagement/like', 'POST', { type: ref.type, id: ref.id, liked }),
    list: () => call(`/api/public/engagement/comments?${q}`),
    post: (body, parent_id) => call('/api/public/engagement/comments', 'POST', { type: ref.type, id: ref.id, body, parent_id }),
    edit: (id, body) => call('/api/public/engagement/comments', 'PATCH', { id, body }),
    remove: (id) => call(`/api/public/engagement/comments?id=${encodeURIComponent(id)}`, 'DELETE'),
  };
}

const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const loginHref = () => {
  try { return `/member/login?next=${encodeURIComponent(location.pathname + location.search)}`; } catch { return '/member/login'; }
};

export default function FeedEngagement({ item }) {
  const ref = item.ref;
  const key = ref ? `${ref.type}:${ref.id}` : null;
  const backend = useMemo(() => (ref ? backendFor(ref) : null), [ref]);
  const { counts, liked } = useEngagement(key);
  const me = useMemberSession();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [pop, setPop] = useState(false);
  const busy = useRef(false);
  const panelId = useId();

  if (!ref) return null;
  const c = counts || { likes: 0, comments: 0, shares: 0 };

  const toggleLike = async () => {
    if (!me) { setNotice('login-like'); return; }
    if (busy.current) return;
    busy.current = true;
    const before = read(key);
    const want = !before.liked;
    const base = before.counts || c;
    // Optimistic: the card changes at once …
    update(key, { liked: want, counts: { likes: Math.max(0, base.likes + (want ? 1 : -1)) } });
    if (want) { setPop(true); setTimeout(() => setPop(false), 450); }
    const r = await backend.like(want);
    busy.current = false;
    if (r?.ok) {
      update(key, { liked: !!r.liked, counts: { likes: Number(r.likes) || 0 } });
      setNotice('');
    } else {
      // … and goes back exactly as it was if the server says no.
      update(key, { liked: before.liked, counts: { likes: base.likes } });
      setNotice(r?.error === 'UNAUTHORIZED' || r?.error === 'SIGN_IN_REQUIRED' ? 'login-like' : (r?.message || 'Could not update your like.'));
    }
  };

  const hasCounts = c.likes > 0 || c.comments > 0 || c.shares > 0;

  return (
    <div className="tnr-fe" data-open={open ? 'true' : 'false'}>
      {/* Counts — real numbers from the server, or nothing at all. */}
      {hasCounts && (
        <div className="tnr-fe-counts">
          {c.likes > 0 && (
            <span className="tnr-fe-likes">
              <span className="tnr-fe-likes-ico" aria-hidden="true"><ThumbsUp size={11} strokeWidth={2.6} /></span>
              {c.likes.toLocaleString()}<span className="sr-only"> {c.likes === 1 ? 'like' : 'likes'}</span>
            </span>
          )}
          <span className="tnr-fe-counts-right">
            {c.comments > 0 && (
              <button type="button" className="tnr-fe-countlink" onClick={() => setOpen(true)}>
                {plural(c.comments, 'comment', 'comments')}
              </button>
            )}
            {c.shares > 0 && <span>{plural(c.shares, 'share', 'shares')}</span>}
          </span>
        </div>
      )}

      <div className="tnr-fe-actions" role="group" aria-label="Post actions">
        <button type="button" className="tnr-fe-btn" data-on={liked ? 'true' : 'false'} data-pop={pop ? 'true' : 'false'}
          aria-pressed={liked} onClick={toggleLike}>
          <ThumbsUp size={18} strokeWidth={liked ? 2.5 : 2} aria-hidden="true" className="tnr-fe-ico" />
          <span>{liked ? 'Liked' : 'Like'}</span>
        </button>
        <button type="button" className="tnr-fe-btn" data-on={open ? 'true' : 'false'}
          aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(o => !o)}>
          <MessageCircle size={18} strokeWidth={2} aria-hidden="true" className="tnr-fe-ico" />
          <span>Comment</span>
        </button>
        <ShareButton item={item} refKey={key} />
      </div>

      {notice && (
        <p className="tnr-fe-notice" role="status">
          {notice === 'login-like'
            ? <>Please <a href={loginHref()}>log in</a> to like posts. Not a member yet? <a href="/membership/apply">Register</a>.</>
            : notice}
          <button type="button" aria-label="Dismiss" onClick={() => setNotice('')}><X size={14} aria-hidden="true" /></button>
        </p>
      )}

      <div id={panelId} className="tnr-fe-panel" hidden={!open}>
        {open && <Comments refKey={key} backend={backend} me={me} />}
      </div>
    </div>
  );
}

/* ── Comments ─────────────────────────────────────────────────────────────── */

const PAGE = 5;            // newest top-level comments shown at first
const REPLIES_SHOWN = 2;   // replies shown under each before "View more"

function Comments({ refKey, backend, me }) {
  const [rows, setRows] = useState(null);       // null = loading
  const [authorId, setAuthorId] = useState(null);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [replyTo, setReplyTo] = useState(null);

  const load = useCallback(async () => {
    setError('');
    const j = await backend.list();
    if (!j?.ok) { setError(j?.message || 'Could not load comments.'); setRows([]); return; }
    setRows(j.comments || []);
    setAuthorId(j.author_id || null);
  }, [backend]);
  useEffect(() => { load(); }, [load]);

  const top = (rows || []).filter(r => !r.parent_id);
  const repliesOf = (id) => (rows || []).filter(r => r.parent_id === id);
  const visibleTop = top.slice(Math.max(0, top.length - shown));
  const earlier = top.length - visibleTop.length;

  const setCount = (delta) => {
    const cur = read(refKey).counts || { likes: 0, comments: 0, shares: 0 };
    update(refKey, { counts: { comments: Math.max(0, cur.comments + delta) } });
  };
  const added = (c) => { setRows(rs => [...(rs || []), c]); setCount(+1); setReplyTo(null); };
  const changed = (id, patch) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));
  const removed = (id) => {
    const gone = 1 + (rows || []).filter(r => r.parent_id === id).length;
    setRows(rs => rs.filter(r => r.id !== id && r.parent_id !== id));
    setCount(-gone);
  };

  return (
    <div className="tnr-fe-comments">
      {rows === null && <p className="tnr-fe-muted" role="status">Loading comments…</p>}
      {error && <p className="tnr-fe-error" role="alert">{error} <button type="button" onClick={load}>Try again</button></p>}
      {rows && !rows.length && !error && <p className="tnr-fe-muted">No comments yet. {me ? 'Start the conversation.' : ''}</p>}

      {earlier > 0 && (
        <button type="button" className="tnr-fe-more" onClick={() => setShown(s => s + 10)}>
          View {Math.min(10, earlier)} earlier comment{Math.min(10, earlier) === 1 ? '' : 's'}
        </button>
      )}

      <ul className="tnr-fe-list">
        {visibleTop.map(c => (
          <li key={c.id}>
            <Comment c={c} me={me} authorId={authorId} backend={backend}
              onChanged={changed} onRemoved={removed} onReply={() => setReplyTo(c.id)} />
            <Replies list={repliesOf(c.id)} me={me} authorId={authorId} backend={backend}
              onChanged={changed} onRemoved={removed} onReply={() => setReplyTo(c.id)} />
            {replyTo === c.id && (
              <div className="tnr-fe-replybox">
                <Composer me={me} backend={backend} parentId={c.id} autoFocus
                  placeholder={`Reply to ${c.author?.full_name || 'this comment'}…`}
                  onPosted={added} onCancel={() => setReplyTo(null)} />
              </div>
            )}
          </li>
        ))}
      </ul>

      <Composer me={me} backend={backend} parentId={null} placeholder="Write a comment…" onPosted={added} />
    </div>
  );
}

function Replies({ list, ...rest }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, REPLIES_SHOWN);
  return (
    <ul className="tnr-fe-replies">
      {shown.map(r => <li key={r.id}><Comment c={r} reply {...rest} /></li>)}
      {!all && list.length > REPLIES_SHOWN && (
        <li><button type="button" className="tnr-fe-more" onClick={() => setAll(true)}>
          <CornerDownRight size={13} aria-hidden="true" /> View {list.length - REPLIES_SHOWN} more {list.length - REPLIES_SHOWN === 1 ? 'reply' : 'replies'}
        </button></li>
      )}
    </ul>
  );
}

const REASONS = [['spam', 'Spam'], ['abuse', 'Abusive or offensive'], ['harassment', 'Harassment'],
  ['misinformation', 'False information'], ['privacy', 'Shares private information'], ['other', 'Something else']];

function Comment({ c, reply = false, me, authorId, backend, onChanged, onRemoved, onReply }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(c.body);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [reporting, setReporting] = useState(false);
  const mine = !!me && c.member_id === me.id;
  const canEdit = mine && withinEditWindow(c.created_at);
  const canRemove = mine || (!!me && backend.source === 'opinion' && authorId && me.id === authorId);

  const save = async () => {
    const problem = validateComment(draft);
    if (problem) { setMsg(problem); return; }
    setBusy(true);
    const r = await backend.edit(c.id, draft);
    setBusy(false);
    if (r?.ok) { onChanged(c.id, { body: r.body ?? draft, edited_at: r.edited_at || new Date().toISOString() }); setEditing(false); setMsg(''); }
    else setMsg(r?.message || 'Could not save that change.');
  };
  const remove = async () => {
    if (!window.confirm('Remove this comment?')) return;
    setBusy(true);
    const r = await backend.remove(c.id);
    setBusy(false);
    if (r?.ok) onRemoved(c.id); else setMsg(r?.message || 'Could not remove that comment.');
  };
  const report = async (reason) => {
    setBusy(true);
    const r = await call('/api/member/engagement/report', 'POST', { source: backend.source, comment_id: c.id, reason });
    setBusy(false); setReporting(false);
    setMsg(r?.ok ? 'Thank you. A moderator will review this comment.' : (r?.message || 'Could not send your report.'));
  };

  return (
    <article className="tnr-fe-comment" data-reply={reply ? 'true' : 'false'}>
      <Avatar src={c.author?.photo_url} gender={c.author?.gender} name={c.author?.full_name || 'Member'}
        className={reply ? 'w-7 h-7 shrink-0' : 'w-8 h-8 shrink-0'} />
      <div className="tnr-fe-cbody">
        <div className="tnr-fe-bubble">
          <span className="tnr-fe-name">{c.author?.full_name || 'TNR Member'}</span>
          {editing ? (
            <>
              <textarea className="tnr-fe-input" value={draft} maxLength={COMMENT_MAX} rows={3}
                aria-label="Edit your comment" onChange={e => setDraft(e.target.value)} />
              <div className="tnr-fe-row">
                <button type="button" className="tnr-fe-small tnr-fe-small--primary" disabled={busy} onClick={save}>Save</button>
                <button type="button" className="tnr-fe-small" onClick={() => { setEditing(false); setDraft(c.body); setMsg(''); }}>Cancel</button>
              </div>
            </>
          ) : commentParagraphs(c.body).map((p, i) => <p key={i} className="tnr-fe-text">{p}</p>)}
        </div>
        <div className="tnr-fe-meta">
          <time dateTime={c.created_at}>{timeAgo(c.created_at)}</time>
          {c.edited_at && <span>· edited</span>}
          {me && !editing && <button type="button" onClick={onReply}>Reply</button>}
          {canEdit && !editing && <button type="button" onClick={() => setEditing(true)}><Pencil size={12} aria-hidden="true" /> Edit</button>}
          {canRemove && !editing && <button type="button" onClick={remove} disabled={busy}><Trash2 size={12} aria-hidden="true" /> Delete</button>}
          {me && !mine && !editing && (
            <button type="button" onClick={() => setReporting(r => !r)} aria-expanded={reporting}><Flag size={12} aria-hidden="true" /> Report</button>
          )}
        </div>
        {reporting && (
          <div className="tnr-fe-report" role="group" aria-label="Why are you reporting this comment?">
            <span>Why are you reporting this?</span>
            <div className="tnr-fe-reasons">
              {REASONS.map(([k, l]) => <button key={k} type="button" disabled={busy} onClick={() => report(k)}>{l}</button>)}
            </div>
          </div>
        )}
        {msg && <p className="tnr-fe-msg" role="status">{msg}</p>}
      </div>
    </article>
  );
}

function Composer({ me, backend, parentId, placeholder, onPosted, onCancel, autoFocus = false }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const box = useRef(null);

  useEffect(() => { if (autoFocus && me) box.current?.focus({ preventScroll: true }); }, [autoFocus, me]);

  if (me === undefined) return null;
  if (!me) {
    return (
      <p className="tnr-fe-login">
        <MessageSquareText size={15} aria-hidden="true" />
        <span><a href={loginHref()}>Log in</a> to join the conversation. Not a member? <a href="/membership/apply">Register</a>.</span>
      </p>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateComment(text);
    if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    const r = await backend.post(text, parentId);
    setBusy(false);
    if (r?.ok && r.comment) { setText(''); onPosted(r.comment); }
    else setErr(r?.message || 'Could not post your comment.');
  };

  return (
    <form className="tnr-fe-composer" onSubmit={submit}>
      <Avatar src={me.photo_url} gender={me.gender} name={me.full_name || 'You'} className="w-8 h-8 shrink-0" />
      <div className="tnr-fe-field">
        <textarea ref={box} className="tnr-fe-input" value={text} rows={1} maxLength={COMMENT_MAX}
          placeholder={placeholder} aria-label={placeholder}
          /* On a phone the keyboard covers the lower half of the screen; keep
             the box in view above it once it has opened. */
          onFocus={(e) => { const el = e.currentTarget; setTimeout(() => el.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 300); }}
          onChange={e => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(160, e.target.scrollHeight)}px`; }}
          onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e); }} />
        <div className="tnr-fe-row">
          {text.length > COMMENT_MAX - 200 && <span className="tnr-fe-muted">{COMMENT_MAX - text.length} left</span>}
          {onCancel && <button type="button" className="tnr-fe-small" onClick={onCancel}>Cancel</button>}
          <button type="submit" className="tnr-fe-send" disabled={busy || !text.trim()} aria-label={parentId ? 'Post reply' : 'Post comment'}>
            <Send size={15} aria-hidden="true" /> {busy ? 'Posting…' : 'Post'}
          </button>
        </div>
        {err && <p className="tnr-fe-error" role="alert">{err}</p>}
      </div>
    </form>
  );
}

/* ── Share ────────────────────────────────────────────────────────────────── */

const browserKey = () => {
  try {
    let k = localStorage.getItem('tnr_like_key');
    if (!k) { k = crypto.randomUUID(); localStorage.setItem('tnr_like_key', k); }
    return k;
  } catch { return ''; }
};

function ShareButton({ item, refKey }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrap = useRef(null);
  const url = typeof window !== 'undefined' ? new URL(item.href, window.location.origin).href : item.href;
  const canNative = typeof navigator !== 'undefined' && !!navigator.share;

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  /* Counted only once the person has done something: the share window has
     been opened, the link copied, or the phone's share sheet completed. */
  const track = async (channel) => {
    const r = await call('/api/public/engagement/share', 'POST', { type: item.ref.type, id: item.ref.id, channel, key: browserKey() });
    if (r?.ok) update(refKey, { counts: { shares: Number(r.shares) || 0 } });
  };

  const native = async () => {
    setOpen(false);
    try { await navigator.share({ title: item.title, text: item.text || item.title, url }); track('native'); }
    catch { /* cancelled: nothing shared, nothing counted */ }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy'); }
    catch { window.prompt('Copy this link:', url); }
  };
  const text = encodeURIComponent(`${item.title} — ${url}`);

  return (
    <div className="tnr-fe-sharewrap" ref={wrap}>
      <button type="button" className="tnr-fe-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Share2 size={18} strokeWidth={2} aria-hidden="true" className="tnr-fe-ico" />
        <span>Share</span>
      </button>
      {open && (
        <div className="tnr-fe-menu" role="menu" aria-label="Share this post">
          {canNative && (
            <button type="button" role="menuitem" onClick={native}><Share2 size={16} aria-hidden="true" /> Share via…</button>
          )}
          <a role="menuitem" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer"
            onClick={() => { setOpen(false); track('whatsapp'); }}>
            <span className="tnr-fe-brand tnr-fe-brand--wa" aria-hidden="true">W</span> WhatsApp
          </a>
          <a role="menuitem" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer"
            onClick={() => { setOpen(false); track('facebook'); }}>
            <span className="tnr-fe-brand tnr-fe-brand--fb" aria-hidden="true">f</span> Facebook
          </a>
          <button type="button" role="menuitem" onClick={copy}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />} {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
      )}
    </div>
  );
}
