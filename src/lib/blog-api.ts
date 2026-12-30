/** Shared checks for the /api/blog/* routes, which the blog post page calls with JSON. */
import type { APIContext } from 'astro';
import { env } from './env';

export const json = (data: object, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** The JSON body, or null. Other sites can't send this content type without permission, so it also blocks cross-site posts. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > 20_000) return null;
  try {
    const d = JSON.parse(text) as unknown;
    return d && typeof d === 'object' ? (d as Record<string, unknown>) : null;
  } catch { return null; }
}

/** Per-connection limit (wrangler.jsonc "ratelimits"). The IP address is only used for this and never saved. */
export async function tooMany(ctx: APIContext, which: 'BLOG_WRITE_LIMIT' | 'BLOG_EVENT_LIMIT'): Promise<boolean> {
  const limiter = env[which];
  if (!limiter) return false;
  return !(await limiter.limit({ key: ctx.request.headers.get('cf-connecting-ip') ?? 'local' })).success;
}

export const toId = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : 0);
export const getLivePost = (db: D1Database, id: number) =>
  db.prepare("SELECT id, body_md FROM posts WHERE id = ? AND status = 'published' AND published_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')")
    .bind(id).first<{ id: number; body_md: string }>();
