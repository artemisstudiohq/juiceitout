/** Counting who opens a blog post, where they came from, and what they tap. Shown at /admin/posts/<id>/stats. */
import { renderMarkdown } from './markdown';

/** Names used in links we make ourselves (?from=…) and in utm_source. Apps like WhatsApp don't say where a tap came from, so the link has to. */
const TAGS: Record<string, string> = {
  whatsapp: 'WhatsApp', facebook: 'Facebook', x: 'X (Twitter)', twitter: 'X (Twitter)', instagram: 'Instagram', tiktok: 'TikTok',
  linkedin: 'LinkedIn', email: 'Email', newsletter: 'Email',
};
const HOSTS: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X (Twitter)'],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp/, 'WhatsApp'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
  [/^mail\.|(^|\.)outlook\.|^com\.google\.android\.gm$/, 'Email'], [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, 'Google search'],
  [/(^|\.)(bing\.com|duckduckgo\.com|search\.yahoo\.com)$/, 'Other search'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
];
export const DIRECT = 'Typed in or unknown';
export const OWN_SITE = 'Your website';

export function sourceOf(tag: unknown, referrer: unknown, ownHost: string): string {
  const known = TAGS[String(tag ?? '').toLowerCase()];
  if (known) return known;
  let host = '';
  try { host = new URL(String(referrer ?? '')).hostname.toLowerCase(); } catch { return DIRECT; }
  if (!host) return DIRECT;
  const bare = (h: string) => h.replace(/^www\./, '');
  if (bare(host) === bare(ownHost)) return OWN_SITE;
  return HOSTS.find(([re]) => re.test(host))?.[1] ?? bare(host).slice(0, 80);
}

export const SHARES = ['WhatsApp', 'Facebook', 'X (Twitter)', 'Copy link', 'Phone share menu'];

/** Only links that really are in the post are counted, so nobody can write their own into the stats. */
export function linksIn(bodyMd: string): Set<string> {
  return new Set([...renderMarkdown(bodyMd).matchAll(/<a href="([^"]*)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')));
}

export type PostEvent =
  | { type: 'view'; source: string }
  | { type: 'read' }
  | { type: 'link' | 'share'; target: string };

export async function recordEvent(db: D1Database, postId: number, visitor: string, view: string, e: PostEvent): Promise<void> {
  if (e.type === 'view') {
    await db.prepare('INSERT OR IGNORE INTO post_views (id, post_id, visitor, source) VALUES (?, ?, ?, ?)').bind(view, postId, visitor, e.source).run();
  } else if (e.type === 'read') {
    await db.prepare('UPDATE post_views SET read_end = 1 WHERE id = ? AND post_id = ?').bind(view, postId).run();
  } else {
    await db.prepare('INSERT INTO post_clicks (post_id, visitor, kind, target) VALUES (?, ?, ?, ?)').bind(postId, visitor, e.type, e.target).run();
  }
}

export interface Totals { views: number; visitors: number; readers: number; clicks: number; clickers: number; shares: number; likes: number; comments: number }
export interface DayRow { day: string; views: number; visitors: number }

/** Days are Lagos days (UTC+1). */
const LAGOS_DAY = "date(created_at, '+1 hour')";

/** `since` is an ISO time, or '' for everything. */
export async function postStats(db: D1Database, postId: number, since: string) {
  const all = <T>(sql: string) => db.prepare(sql).bind(postId, since).all<T>();
  const [totals, days, sources, links, shares] = await Promise.all([
    db.prepare(
      `SELECT (SELECT COUNT(*) FROM post_views WHERE post_id = ?1 AND created_at >= ?2) AS views,
         (SELECT COUNT(DISTINCT visitor) FROM post_views WHERE post_id = ?1 AND created_at >= ?2) AS visitors,
         (SELECT COUNT(DISTINCT visitor) FROM post_views WHERE post_id = ?1 AND created_at >= ?2 AND read_end = 1) AS readers,
         (SELECT COUNT(*) FROM post_clicks WHERE post_id = ?1 AND created_at >= ?2 AND kind = 'link') AS clicks,
         (SELECT COUNT(DISTINCT visitor) FROM post_clicks WHERE post_id = ?1 AND created_at >= ?2 AND kind = 'link') AS clickers,
         (SELECT COUNT(*) FROM post_clicks WHERE post_id = ?1 AND created_at >= ?2 AND kind = 'share') AS shares,
         (SELECT COUNT(*) FROM post_likes WHERE post_id = ?1 AND created_at >= ?2) AS likes,
         (SELECT COUNT(*) FROM post_comments WHERE post_id = ?1 AND created_at >= ?2 AND status = 'visible' AND is_team = 0) AS comments`,
    ).bind(postId, since).first<Totals>(),
    all<DayRow>(`SELECT ${LAGOS_DAY} AS day, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors FROM post_views WHERE post_id = ?1 AND created_at >= ?2 GROUP BY day ORDER BY day`),
    all<{ label: string; people: number; n: number }>('SELECT source AS label, COUNT(DISTINCT visitor) AS people, COUNT(*) AS n FROM post_views WHERE post_id = ?1 AND created_at >= ?2 GROUP BY source ORDER BY people DESC, n DESC LIMIT 12'),
    all<{ label: string; people: number; n: number }>("SELECT target AS label, COUNT(DISTINCT visitor) AS people, COUNT(*) AS n FROM post_clicks WHERE post_id = ?1 AND created_at >= ?2 AND kind = 'link' GROUP BY target ORDER BY n DESC LIMIT 30"),
    all<{ label: string; people: number; n: number }>("SELECT target AS label, COUNT(DISTINCT visitor) AS people, COUNT(*) AS n FROM post_clicks WHERE post_id = ?1 AND created_at >= ?2 AND kind = 'share' GROUP BY target ORDER BY n DESC"),
  ]);
  return { totals: totals!, days: days.results, sources: sources.results, links: links.results, shares: shares.results };
}

const DAY = 864e5;
export const lagosDay = (d: Date) => new Date(d.getTime() + 36e5).toISOString().slice(0, 10);

/** One bar per day with the empty days filled in; per week or month when there would be too many bars. */
export function bars(days: DayRow[], from: string, to: string): { label: string; views: number }[] {
  const byDay = new Map(days.map((d) => [d.day, d.views]));
  const count = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const step = count <= 31 ? 1 : count <= 200 ? 7 : 30;
  const fmt = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const out: { label: string; views: number }[] = [];
  // Count back from today so the last bar is always a full one.
  for (let end = Date.parse(to); end >= Date.parse(from); end -= step * DAY) {
    const start = Math.max(end - (step - 1) * DAY, Date.parse(from));
    let views = 0;
    for (let t = start; t <= end; t += DAY) views += byDay.get(new Date(t).toISOString().slice(0, 10)) ?? 0;
    out.unshift({ label: start === end ? fmt(end) : `${fmt(start)} to ${fmt(end)}`, views });
  }
  return out;
}
