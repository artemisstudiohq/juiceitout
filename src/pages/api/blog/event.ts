import type { APIRoute } from 'astro';
import { env } from '../../../lib/env';
import { SESSION_COOKIE, getSessionAdmin } from '../../../lib/auth';
import { isVisitorId } from '../../../lib/comments';
import { getLivePost, json, readJson, toId, tooMany } from '../../../lib/blog-api';
import { SHARES, linksIn, recordEvent, sourceOf, type PostEvent } from '../../../lib/post-stats';
import { looksLikeBot } from '../../../lib/yes-check';

export const POST: APIRoute = async (ctx) => {
  const d = await readJson(ctx.request);
  if (!d || !isVisitorId(d.visitor) || !isVisitorId(d.view)) return json({ ok: false }, 400);
  // People signed in to the dashboard are the team checking their own post.
  if (looksLikeBot(ctx.request.headers.get('user-agent')) || await getSessionAdmin(env.DB, ctx.cookies.get(SESSION_COOKIE)?.value)) return json({ ok: true });
  if (await tooMany(ctx, 'BLOG_EVENT_LIMIT')) return json({ ok: false }, 429);
  const post = await getLivePost(env.DB, toId(d.post));
  if (!post) return json({ ok: false }, 404);
  const target = String(d.target ?? '');
  const e: PostEvent | null =
    d.type === 'view' ? { type: 'view', source: sourceOf(d.from, d.referrer, ctx.url.hostname) }
    : d.type === 'read' ? { type: 'read' }
    : d.type === 'link' && linksIn(post.body_md).has(target) ? { type: 'link', target: target.slice(0, 500) }
    : d.type === 'share' && SHARES.includes(target) ? { type: 'share', target }
    : null;
  if (!e) return json({ ok: false }, 400);
  await recordEvent(env.DB, post.id, d.visitor, d.view, e);
  return json({ ok: true });
};
