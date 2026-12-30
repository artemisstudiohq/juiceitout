import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { addComment, listThreads, needsApproval, parseComment, setLike } from '../src/lib/comments';
import { DIRECT, OWN_SITE, bars, linksIn, postStats, recordEvent, sourceOf } from '../src/lib/post-stats';

/** The real migrations in an in-memory SQLite, behind the few D1 calls the code uses. */
function testDb() {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) sql.exec(readFileSync(`migrations/${f}`, 'utf8'));
  // D1 numbers its ?1-style parameters the same way SQLite does.
  const args = (q: string, a: any[]) => (/\?1/.test(q) ? [Object.fromEntries(a.map((v, i) => [`?${i + 1}`, v]))] : a);
  const prepare = (q: string, a: any[] = []): any => ({
    bind: (...b: unknown[]) => prepare(q, b),
    first: async () => sql.prepare(q).get(...args(q, a)) ?? null,
    all: async () => ({ results: sql.prepare(q).all(...args(q, a)) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...args(q, a)).changes) } }),
  });
  return { sql, db: { prepare } as unknown as D1Database };
}
const ada = '11111111-1111-1111-1111-111111111111', bola = '22222222-2222-2222-2222-222222222222';
let sql: DatabaseSync, db: D1Database;
beforeEach(() => {
  ({ sql, db } = testDb());
  sql.exec("INSERT INTO posts (id, slug, title, status, published_at) VALUES (1, 'a', 'A', 'published', '2026-01-01T00:00:00.000Z'), (2, 'b', 'B', 'published', '2026-01-01T00:00:00.000Z')");
});
const say = (body: string, replyTo: number | null = null, name = 'Ada', visitor = ada) => addComment(db, { postId: 1, replyTo, name, body, visitor });

describe('comments', () => {
  it('nests replies one level and names who a reply answers', async () => {
    const first = (await say('Lovely post'))!;
    const reply = (await say('I agree', first.id, 'Bola', bola))!;
    const deeper = (await say('Me too', reply.id, 'Chi'))!;
    expect(deeper).toMatchObject({ parent_id: first.id, reply_to_name: 'Bola' });
    const [t] = await listThreads(db, 1);
    expect(t.replies.map((r) => r.body)).toEqual(['I agree', 'Me too']);
    expect(await listThreads(db, 2)).toEqual([]);
    expect(await addComment(db, { postId: 2, replyTo: first.id, name: 'X', body: 'wrong post', visitor: ada })).toBeNull();
  });
  it('holds links and people using the brand name, and lets normal comments through', async () => {
    expect((await say('cheap pills at spam.com'))!.status).toBe('held');
    expect(needsApproval('Juice It Out', 'hi')).toBe(true);
    expect(needsApproval('Ada', 'bit.ly/abc')).toBe(true);
    expect(needsApproval('Ada', 'Thank you.me too! I juice it out daily... 3.5 stars')).toBe(false);
    expect(await listThreads(db, 1)).toEqual([]);
  });
  it('hides replies along with the comment they answer', async () => {
    const c = (await say('one'))!;
    await say('two', c.id);
    sql.prepare("UPDATE post_comments SET status = 'hidden' WHERE id = ?").run(c.id);
    expect(await listThreads(db, 1)).toEqual([]);
    expect(await say('three', c.id)).toBeNull();
  });
  it('does not post twice on a double tap, and slows a flood', async () => {
    expect((await say('same'))!.id).toBe((await say('same'))!.id);
    for (let i = 0; i < 29; i++) await say(`n${i}`);
    expect((await say('one too many'))!.status).toBe('held');
    expect((await addComment(db, { postId: 1, replyTo: null, name: 'Juice It Out', body: 'https://ok.example', visitor: '', team: true }))!.status).toBe('visible');
  });
  it('checks what was typed', () => {
    expect(parseComment({ name: '  Ada  O ', body: ' hi ' })).toEqual({ name: 'Ada O', body: 'hi' });
    for (const bad of [{ name: '', body: 'x' }, { name: 'A', body: ' ' }, { name: 'A', body: 'x'.repeat(2001) }]) expect(parseComment(bad)).toHaveProperty('error');
  });
  it('counts one like per browser and can take it back', async () => {
    const c = (await say('one'))!;
    expect(await setLike(db, 'comment', c.id, ada, true)).toBe(1);
    expect(await setLike(db, 'comment', c.id, ada, true)).toBe(1);
    expect(await setLike(db, 'comment', c.id, bola, true)).toBe(2);
    expect(await setLike(db, 'comment', c.id, ada, false)).toBe(1);
    expect(await setLike(db, 'post', 1, ada, true)).toBe(1);
    expect(await setLike(db, 'post', 99, ada, true)).toBeNull();
  });
});

describe('visitor numbers', () => {
  it('tells people from views, and counts readers and link taps', async () => {
    const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
    await recordEvent(db, 1, ada, id(1), { type: 'view', source: 'WhatsApp' });
    await recordEvent(db, 1, ada, id(1), { type: 'view', source: 'WhatsApp' }); // a retry
    await recordEvent(db, 1, ada, id(2), { type: 'view', source: DIRECT });
    await recordEvent(db, 1, bola, id(3), { type: 'view', source: 'WhatsApp' });
    await recordEvent(db, 2, bola, id(4), { type: 'view', source: 'WhatsApp' });
    await recordEvent(db, 1, ada, id(2), { type: 'read' });
    await recordEvent(db, 1, ada, id(2), { type: 'link', target: '/products' });
    await recordEvent(db, 1, ada, id(2), { type: 'link', target: '/products' });
    await recordEvent(db, 1, bola, id(3), { type: 'share', target: 'WhatsApp' });
    const s = await postStats(db, 1, '');
    expect(s.totals).toMatchObject({ views: 3, visitors: 2, readers: 1, clicks: 2, clickers: 1, shares: 1 });
    expect(s.sources[0]).toMatchObject({ label: 'WhatsApp', people: 2, n: 2 });
    expect(s.links).toMatchObject([{ label: '/products', people: 1, n: 2 }]);
    expect((await postStats(db, 1, '2999-01-01')).totals.views).toBe(0);
  });
  it('works out where people came from', () => {
    const from = (tag: string, ref: string) => sourceOf(tag, ref, 'juiceitouthub.com');
    expect(from('whatsapp', '')).toBe('WhatsApp');
    expect(from('', 'https://l.instagram.com/?u=x')).toBe('Instagram');
    expect(from('', 'https://www.google.com.ng/')).toBe('Google search');
    expect(from('', 'https://mail.google.com/')).toBe('Email');
    expect(from('', 'https://www.juiceitouthub.com/blog')).toBe(OWN_SITE);
    expect(from('<script>', 'https://some.blog/post')).toBe('some.blog');
    expect(from('', '')).toBe(DIRECT);
  });
  it('only accepts links that are in the post', () => {
    const l = linksIn('[buy](https://x.example/?a=1&b=2) and [bad](javascript:alert) and https://auto.example');
    expect(l).toEqual(new Set(['https://x.example/?a=1&b=2', '#', 'https://auto.example']));
  });
  it('fills empty days and groups long periods by week', () => {
    expect(bars([{ day: '2026-12-28', views: 4, visitors: 1 }], '2026-12-28', '2026-12-30').map((b) => b.views)).toEqual([4, 0, 0]);
    const weeks = bars([{ day: '2026-11-01', views: 2, visitors: 1 }, { day: '2026-12-30', views: 3, visitors: 1 }], '2026-11-01', '2026-12-30');
    expect(weeks).toHaveLength(9);
    expect(weeks.reduce((n, b) => n + b.views, 0)).toBe(5);
  });
});
