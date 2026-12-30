import type { APIRoute } from 'astro';
import { env } from '../../../lib/env';
import { addComment, isVisitorId, parseComment } from '../../../lib/comments';
import { getLivePost, json, readJson, toId, tooMany } from '../../../lib/blog-api';

export const POST: APIRoute = async (ctx) => {
  const d = await readJson(ctx.request);
  if (!d || !isVisitorId(d.visitor)) return json({ error: 'Something went wrong. Please refresh the page and try again.' }, 400);
  // Honeypot: real people never fill the hidden "website" field.
  if (d.website) return json({ held: true });
  const c = parseComment(d);
  if ('error' in c) return json(c, 400);
  if (await tooMany(ctx, 'BLOG_WRITE_LIMIT')) return json({ error: 'That’s a lot at once. Please wait a minute and try again.' }, 429);
  const post = await getLivePost(env.DB, toId(d.post));
  if (!post) return json({ error: 'This post is no longer on the site.' }, 404);
  const saved = await addComment(env.DB, { postId: post.id, replyTo: toId(d.replyTo) || null, ...c, visitor: d.visitor });
  if (!saved) return json({ error: 'The comment you’re replying to was removed.' }, 404);
  if (saved.status !== 'visible') return json({ held: true });
  return json({ comment: { id: saved.id, parentId: saved.parent_id, replyToName: saved.reply_to_name, name: saved.name, body: saved.body } });
};
