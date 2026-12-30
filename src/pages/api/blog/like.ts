import type { APIRoute } from 'astro';
import { env } from '../../../lib/env';
import { isVisitorId, setLike } from '../../../lib/comments';
import { json, readJson, toId, tooMany } from '../../../lib/blog-api';

export const POST: APIRoute = async (ctx) => {
  const d = await readJson(ctx.request);
  const id = toId(d?.id);
  if (!d || !id || !isVisitorId(d.visitor) || (d.what !== 'post' && d.what !== 'comment')) return json({ error: 'bad request' }, 400);
  if (await tooMany(ctx, 'BLOG_WRITE_LIMIT')) return json({ error: 'too many' }, 429);
  const likes = await setLike(env.DB, d.what, id, d.visitor, d.on === true);
  return likes === null ? json({ error: 'not found' }, 404) : json({ likes });
};
