/** Comments, replies and likes on blog posts. Admin page: /admin/comments. */
const ago = (t: string) => `strftime('%Y-%m-%dT%H:%M:%fZ','now','-${t}')`;

export const MAX_COMMENT = 2000;
export const TEAM_NAME = 'Juice It Out';

export interface Comment {
  id: number; post_id: number; parent_id: number | null; reply_to_name: string; name: string; body: string;
  is_team: number; status: 'visible' | 'held' | 'hidden'; created_at: string; likes: number;
}
export interface Thread extends Comment { replies: Comment[] }

/** The random id a browser keeps for itself (see src/lib/visitor.ts). */
export const isVisitorId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v);

const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|ng|ru|xyz|info|biz|online|shop)\b|\b[a-z0-9-]+\.[a-z]{2,6}\/\w/i;
const POSES_AS_TEAM = /juice\s*it\s*out|\bjio\b/i;

/** Spam nearly always carries a link, so those wait for approval; so does anyone using the brand's name. */
export const needsApproval = (name: string, body: string) => LINK.test(`${name} ${body}`) || POSES_AS_TEAM.test(name);

export function parseComment(d: { name?: unknown; body?: unknown }): { name: string; body: string } | { error: string } {
  const name = String(d.name ?? '').replace(/\s+/g, ' ').trim();
  const body = String(d.body ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!name) return { error: 'Please add your name.' };
  if (name.length > 60) return { error: 'That name is too long.' };
  if (!body) return { error: 'Please write a comment first.' };
  if (body.length > MAX_COMMENT) return { error: `Please keep it under ${MAX_COMMENT} characters.` };
  return { name, body };
}

export interface NewComment { postId: number; replyTo: number | null; name: string; body: string; visitor: string; team?: boolean }

/** Saves a comment. Returns null when the comment being answered is gone. */
export async function addComment(db: D1Database, c: NewComment): Promise<Comment | null> {
  let parentId: number | null = null, replyToName = '';
  if (c.replyTo) {
    // Visitors can only answer what they can see; the team can answer from the dashboard before approving.
    const target = await db.prepare(`SELECT id, parent_id, name FROM post_comments WHERE id = ? AND post_id = ?${c.team ? '' : " AND status = 'visible'"}`)
      .bind(c.replyTo, c.postId).first<{ id: number; parent_id: number | null; name: string }>();
    if (!target) return null;
    parentId = target.parent_id ?? target.id;
    if (target.parent_id) replyToName = target.name;
  }
  if (!c.team) {
    // A double tap or a retry on a bad connection shows the comment that was already saved.
    const same = await db.prepare(
      `SELECT *, 0 AS likes FROM post_comments WHERE post_id = ? AND visitor = ? AND body = ? AND parent_id IS ? AND created_at > ${ago('10 minutes')} LIMIT 1`,
    ).bind(c.postId, c.visitor, c.body, parentId).first<Comment>();
    if (same) return same;
  }
  let status = 'visible';
  if (!c.team) {
    // A sudden flood across the blog also waits for approval.
    const flood = await db.prepare(`SELECT COUNT(*) AS n FROM post_comments WHERE is_team = 0 AND created_at > ${ago('10 minutes')}`).first<{ n: number }>();
    if (needsApproval(c.name, c.body) || (flood?.n ?? 0) >= 30) status = 'held';
  }
  return db.prepare(
    `INSERT INTO post_comments (post_id, parent_id, reply_to_name, name, body, visitor, is_team, status, seen_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, CASE WHEN ?7 = 1 THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') END)
     RETURNING *, 0 AS likes`,
  ).bind(c.postId, parentId, replyToName, c.name, c.body, c.visitor, c.team ? 1 : 0, status).first<Comment>();
}

/** What visitors see: newest conversation first, replies oldest first. */
export async function listThreads(db: D1Database, postId: number): Promise<Thread[]> {
  const rows = (await db.prepare(
    `SELECT c.id, c.post_id, c.parent_id, c.reply_to_name, c.name, c.body, c.is_team, c.status, c.created_at,
       (SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id = c.id) AS likes
     FROM post_comments c WHERE c.post_id = ? AND c.status = 'visible' ORDER BY c.created_at, c.id`,
  ).bind(postId).all<Comment>()).results;
  const threads = new Map<number, Thread>();
  for (const r of rows) if (!r.parent_id) threads.set(r.id, { ...r, replies: [] });
  for (const r of rows) if (r.parent_id) threads.get(r.parent_id)?.replies.push(r); // replies to a hidden comment go with it
  return [...threads.values()].reverse();
}

/** Like or unlike; returns the new number of likes, or null when the thing isn't on the site. */
export async function setLike(db: D1Database, what: 'post' | 'comment', id: number, visitor: string, on: boolean): Promise<number | null> {
  const [table, col, exists] = what === 'post'
    ? ['post_likes', 'post_id', "SELECT 1 FROM posts WHERE id = ? AND status = 'published'"]
    : ['comment_likes', 'comment_id', "SELECT 1 FROM post_comments WHERE id = ? AND status = 'visible'"];
  if (!(await db.prepare(exists).bind(id).first())) return null;
  await db.prepare(on ? `INSERT OR IGNORE INTO ${table} (${col}, visitor) VALUES (?, ?)` : `DELETE FROM ${table} WHERE ${col} = ? AND visitor = ?`)
    .bind(id, visitor).run();
  return (await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${col} = ?`).bind(id).first<{ n: number }>())?.n ?? 0;
}

export const postLikes = async (db: D1Database, postId: number) =>
  (await db.prepare('SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ?').bind(postId).first<{ n: number }>())?.n ?? 0;
