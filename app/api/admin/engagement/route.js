import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, hasScope } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { logAudit, clientIp } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/* Comment moderation for the feed: reports, and hiding / restoring comments.
 *
 *   GET   ?view=reports   open reports, grouped by comment, most-reported first
 *   GET   ?view=recent    the latest comments on news, stories and opportunities
 *   PATCH { source, comment_id, action: 'hide' | 'restore' | 'dismiss', reason }
 *
 * WHO MAY DO WHAT
 *   Comments on opinions        → admins holding the Opinions area
 *   Comments on everything else → admins holding the Website Content area
 *   Super admins                → both
 * The route itself is open to either area (lib/adminScopes.js); each comment
 * is then checked against its own area here, so an Opinions moderator cannot
 * hide a comment on a news post, nor the other way round.
 *
 * NOTHING IS ERASED. Hiding keeps the comment with who hid it, when and why;
 * restoring puts it back. Every action is written to feed_moderation_log and
 * the admin audit log.
 */

const scopeFor = (source) => (source === 'opinion' ? 'opinions' : 'content');

async function authors(sb, ids) {
  if (!ids.length) return {};
  const { data } = await sb.from('membership_members').select('id, full_name, membership_id').in('id', ids);
  return Object.fromEntries((data || []).map(m => [m.id, { full_name: m.full_name, membership_id: m.membership_id }]));
}

/** Title and public link for the item each comment belongs to. */
async function contexts(sb, feedRows, opinionRows) {
  const out = {};
  const by = (t) => [...new Set(feedRows.filter(c => c.content_type === t).map(c => c.content_id))];
  const [news, stories, opps, ops] = await Promise.all([
    by('news').length ? sb.from('news_posts').select('id, title, slug').in('id', by('news')) : { data: [] },
    by('story').length ? sb.from('success_stories').select('id, title').in('id', by('story')) : { data: [] },
    by('opportunity').length ? sb.from('opportunities').select('id, title').in('id', by('opportunity')) : { data: [] },
    opinionRows.length ? sb.from('opinions').select('id, published_title, title, slug')
      .in('id', [...new Set(opinionRows.map(c => c.opinion_id))]) : { data: [] },
  ]);
  for (const n of news.data || []) out[`news:${n.id}`] = { type: 'News', title: n.title, link: `/media/news/${n.slug}` };
  for (const s of stories.data || []) out[`story:${s.id}`] = { type: 'Success Story', title: s.title, link: `/media/success-stories#story-${s.id}` };
  for (const o of opps.data || []) out[`opportunity:${o.id}`] = { type: 'Opportunity', title: o.title, link: '/opportunities' };
  for (const o of ops.data || []) out[`opinion:${o.id}`] = { type: 'Opinion', title: o.published_title || o.title, link: `/media/opinions/${o.slug}` };
  return out;
}

export async function GET(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const view = new URL(req.url).searchParams.get('view') || 'reports';
  const allowFeed = hasScope(admin, 'content'), allowOpinion = hasScope(admin, 'opinions');

  if (view === 'recent') {
    if (!allowFeed) return ok({ comments: [] });
    const { data, error } = await sb.from('feed_comments')
      .select('id, content_type, content_id, member_id, parent_id, body, status, deleted_at, deleted_by, moderated_by, moderation_reason, created_at, edited_at')
      .order('created_at', { ascending: false }).limit(100);
    if (error) return ok({ comments: [], setup: false });
    const [who, ctx] = await Promise.all([authors(sb, [...new Set((data || []).map(c => c.member_id))]), contexts(sb, data || [], [])]);
    return ok({
      comments: (data || []).map(c => ({ ...c, source: 'feed', author: who[c.member_id] || null, on: ctx[`${c.content_type}:${c.content_id}`] || null })),
    });
  }

  // Open reports, grouped by comment.
  const { data: reports, error } = await sb.from('feed_comment_reports')
    .select('id, source, comment_id, member_id, reason, note, created_at')
    .eq('status', 'open').order('created_at', { ascending: false }).limit(500);
  if (error) return ok({ items: [], setup: false });

  const visible = (reports || []).filter(r => (r.source === 'opinion' ? allowOpinion : allowFeed));
  const groups = new Map();
  for (const r of visible) {
    const k = `${r.source}:${r.comment_id}`;
    if (!groups.has(k)) groups.set(k, { source: r.source, comment_id: r.comment_id, reports: [] });
    groups.get(k).reports.push(r);
  }
  const feedIds = [...groups.values()].filter(g => g.source === 'feed').map(g => g.comment_id);
  const opIds = [...groups.values()].filter(g => g.source === 'opinion').map(g => g.comment_id);
  const [fc, oc] = await Promise.all([
    feedIds.length ? sb.from('feed_comments').select('id, content_type, content_id, member_id, body, status, deleted_at, created_at').in('id', feedIds) : { data: [] },
    opIds.length ? sb.from('opinion_comments').select('id, opinion_id, member_id, body, deleted_at, deleted_by, created_at').in('id', opIds) : { data: [] },
  ]);
  const people = await authors(sb, [...new Set([
    ...(fc.data || []).map(c => c.member_id), ...(oc.data || []).map(c => c.member_id), ...visible.map(r => r.member_id),
  ])]);
  const ctx = await contexts(sb, fc.data || [], oc.data || []);
  const feedBy = Object.fromEntries((fc.data || []).map(c => [c.id, c]));
  const opBy = Object.fromEntries((oc.data || []).map(c => [c.id, c]));

  const items = [...groups.values()].map(g => {
    const c = g.source === 'feed' ? feedBy[g.comment_id] : opBy[g.comment_id];
    const hidden = !c ? true : g.source === 'feed' ? c.status !== 'approved' || !!c.deleted_at : !!c.deleted_at;
    return {
      source: g.source, comment_id: g.comment_id,
      body: c?.body ?? '(comment no longer exists)', created_at: c?.created_at || null,
      author: c ? people[c.member_id] || null : null, hidden,
      on: c ? ctx[g.source === 'feed' ? `${c.content_type}:${c.content_id}` : `opinion:${c.opinion_id}`] || null : null,
      reports: g.reports.map(r => ({ reason: r.reason, note: r.note, at: r.created_at, by: people[r.member_id]?.full_name || 'Member' })),
    };
  }).sort((a, b) => b.reports.length - a.reports.length);

  return ok({ items });
}

export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const source = String(b?.source || ''), id = String(b?.comment_id || '').trim();
  const action = String(b?.action || '');
  const reason = String(b?.reason || '').trim().slice(0, 300) || null;
  if (!['feed', 'opinion'].includes(source) || !id || !['hide', 'restore', 'dismiss'].includes(action))
    return fail('INVALID', 400, { message: 'Unknown moderation action.' });
  if (!hasScope(admin, scopeFor(source)))
    return fail('FORBIDDEN', 403, { message: `This comment is moderated by admins with the ${source === 'opinion' ? 'Opinions' : 'Website Content'} area.` });
  if (action === 'hide' && !reason) return fail('REASON_REQUIRED', 400, { message: 'Give a short reason — it is kept with the record.' });

  const sb = supabaseAdmin();
  const who = admin.username || 'admin';
  const now = new Date().toISOString();
  const table = source === 'feed' ? 'feed_comments' : 'opinion_comments';
  const { data: c } = await sb.from(table).select('*').eq('id', id).maybeSingle();
  if (!c) return fail('NOT_FOUND', 404, { message: 'Comment not found.' });

  let error = null;
  if (action === 'hide') {
    ({ error } = source === 'feed'
      ? await sb.from('feed_comments').update({ status: 'hidden', moderated_by: who, moderated_at: now, moderation_reason: reason, updated_at: now }).eq('id', id)
      : await sb.from('opinion_comments').update({ deleted_at: now, deleted_by: who, updated_at: now }).eq('id', id));
  } else if (action === 'restore') {
    // A comment its own writer deleted stays deleted — that was their choice.
    if (c.deleted_by === 'self' || c.deleted_by === 'author') return fail('NOT_RESTORABLE', 409, { message: 'Its writer removed this comment, so it cannot be restored.' });
    ({ error } = source === 'feed'
      ? await sb.from('feed_comments').update({ status: 'approved', moderated_by: who, moderated_at: now, moderation_reason: reason, deleted_at: null, deleted_by: null, updated_at: now }).eq('id', id)
      : await sb.from('opinion_comments').update({ deleted_at: null, deleted_by: null, updated_at: now }).eq('id', id));
  }
  if (error) return fail('MODERATION_FAILED', 500, { message: 'Could not update that comment.' });

  // Close the reports either way: hidden → actioned, dismissed → dismissed.
  await sb.from('feed_comment_reports')
    .update({ status: action === 'dismiss' ? 'dismissed' : 'actioned', resolved_by: who, resolved_at: now })
    .eq('source', source).eq('comment_id', id).eq('status', 'open');

  await sb.from('feed_moderation_log').insert({
    source, comment_id: id, action: action === 'dismiss' ? 'dismiss_reports' : action, actor: who, reason,
  });
  await logAudit({
    action: `COMMENT_${action.toUpperCase()}`, actor: who, ip: clientIp(req),
    details: `${source} comment ${id}${reason ? ` — ${reason}` : ''}`.slice(0, 200),
  });
  return ok({ done: true, action });
}
