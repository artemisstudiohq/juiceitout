import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ env: { SITE_URL: 'https://jio.example', RESEND_API_KEY: 'test-key', EMAIL_FROM: 'JIO <hello@jio.example>' } }));
import { subscribe } from '../src/lib/db';
import { audienceCount } from '../src/lib/email/mailer';
import { confirmJoin, processPendingSignups, requestJoin, sendConfirmation } from '../src/lib/signup';
import { isHuman } from '../src/lib/turnstile';
import { openWorkbook, sendWorkbook, signUp } from '../src/lib/yes-check';

/** The real migrations in an in-memory SQLite, behind the few D1 calls the code uses. */
function testDb() {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) sql.exec(readFileSync(`migrations/${f}`, 'utf8'));
  const prepare = (q: string, args: any[] = []): any => ({
    bind: (...a: unknown[]) => prepare(q, a),
    first: async () => sql.prepare(q).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(q).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...args).changes) } }),
  });
  return { sql, db: { prepare } as unknown as D1Database };
}

let sql: DatabaseSync, db: D1Database, sent: { to: string[]; subject: string; text: string }[], mailUp: boolean;
beforeEach(() => {
  ({ sql, db } = testDb());
  sent = [];
  mailUp = true;
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (!mailUp) return new Response('daily limit', { status: 429 });
    sent.push(JSON.parse(String(init.body)));
    return Response.json({ id: '1' });
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const pending = (email: string) => sql.prepare('SELECT * FROM pending_signups WHERE email = ?').get(email) as any;
const person = (email: string) => sql.prepare('SELECT * FROM subscribers WHERE email = ?').get(email) as any;

describe('confirming a newsletter sign-up', () => {
  it('keeps people off the list until they use the link in the email', async () => {
    expect(await requestJoin(db, 'Ada@Example.com ', '', 'newsletter')).toBe(true);
    await sendConfirmation(db, 'Ada@Example.com');
    expect(await audienceCount(db, 'all')).toBe(0);
    const { token } = pending('ada@example.com');
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(['ada@example.com']);
    expect(sent[0].text).toContain(`https://jio.example/confirm?token=${token}`);

    expect(await confirmJoin(db, token)).toEqual({ email: 'ada@example.com', justJoined: true });
    expect(await audienceCount(db, 'all')).toBe(1);
    expect(pending('ada@example.com')).toBeUndefined();
    // Opening the link again is fine, but only the first time counts as joining.
    expect(await confirmJoin(db, token)).toEqual({ email: 'ada@example.com', justJoined: false });
    expect(await confirmJoin(db, 'nonsense')).toBeNull();
  });

  it('leaves people already on the list alone', async () => {
    await subscribe(db, 'old@example.com', 'Old', 'newsletter');
    expect(await requestJoin(db, 'old@example.com', '', 'newsletter')).toBe(false);
    expect(person('old@example.com').status).toBe('subscribed');
    expect(pending('old@example.com')).toBeUndefined();
  });

  it('puts someone who was left out of sends back in once they confirm, not before', async () => {
    await subscribe(db, 'g@example.com', '', 'newsletter');
    sql.exec("UPDATE subscribers SET left_out_at = '2026-12-27T00:00:00.000Z'");
    expect(await requestJoin(db, 'g@example.com', '', 'newsletter')).toBe(true);
    expect(person('g@example.com').left_out_at).not.toBeNull();
    await confirmJoin(db, pending('g@example.com').token);
    expect(person('g@example.com').left_out_at).toBeNull();
    expect(await audienceCount(db, 'all')).toBe(1);
  });

  it('asks someone who unsubscribed to confirm again, and an old link cannot re-add them', async () => {
    await requestJoin(db, 'b@example.com', '', 'newsletter');
    const { token } = pending('b@example.com');
    await confirmJoin(db, token);
    sql.exec("UPDATE subscribers SET status = 'unsubscribed'");
    expect(await confirmJoin(db, token)).toBeNull();
    expect(await requestJoin(db, 'b@example.com', '', 'newsletter')).toBe(true);
    expect(person('b@example.com').status).toBe('unsubscribed');
    await confirmJoin(db, pending('b@example.com').token);
    expect(person('b@example.com').status).toBe('subscribed');
  });

  it('cannot be used to flood an inbox', async () => {
    await requestJoin(db, 'c@example.com', '', 'newsletter');
    await sendConfirmation(db, 'c@example.com');
    await sendConfirmation(db, 'c@example.com');
    expect(sent).toHaveLength(1);
    for (let i = 0; i < 5; i++) {
      sql.exec("UPDATE pending_signups SET email_tried_at = '2020-01-01T00:00:00.000Z'");
      await requestJoin(db, 'c@example.com', '', 'newsletter');
      await sendConfirmation(db, 'c@example.com');
    }
    expect(sent).toHaveLength(3);
  });

  it('retries an email that failed, and forgets sign-ups nobody confirmed', async () => {
    mailUp = false;
    await requestJoin(db, 'd@example.com', '', 'newsletter');
    await expect(sendConfirmation(db, 'd@example.com')).rejects.toThrow('429');
    mailUp = true;
    await processPendingSignups(db);
    expect(sent).toHaveLength(0); // too soon
    sql.exec("UPDATE pending_signups SET email_tried_at = strftime('%Y-%m-%dT%H:%M:%fZ','now','-31 minutes')");
    await processPendingSignups(db);
    expect(sent).toHaveLength(1);
    sql.exec("UPDATE pending_signups SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now','-31 days')");
    await processPendingSignups(db);
    expect(pending('d@example.com')).toBeUndefined();
  });
});

describe('The Yes Check', () => {
  it('adds someone to the list when they open the workbook, not before', async () => {
    await signUp(db, 'e@example.com', 'Efe');
    await sendWorkbook(db, 'e@example.com');
    const unsubscribe = pending('e@example.com').token;
    expect(sent[0].text).toContain(`/unsubscribe?token=${unsubscribe}`);
    const { token } = sql.prepare('SELECT token FROM yes_check_signups').get() as { token: string };
    await openWorkbook(db, token, false); // a link preview
    expect(await audienceCount(db, 'all')).toBe(0);
    await openWorkbook(db, token, true);
    expect(person('e@example.com')).toMatchObject({ status: 'subscribed', source: 'yes-check', name: 'Efe', unsubscribe_token: unsubscribe });
  });
});

describe('buyers', () => {
  it('join straight away', async () => {
    await subscribe(db, 'f@example.com', 'Femi', 'selar');
    expect(await audienceCount(db, 'all')).toBe(1);
  });
});

describe('robot check', () => {
  const form = (token?: string) => { const f = new FormData(); if (token) f.set('cf-turnstile-response', token); return f; };
  const answer = (body: object) => vi.stubGlobal('fetch', async () => Response.json(body));
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); });

  it('turns away forms without a pass or with a bad one', async () => {
    answer({ success: false, 'error-codes': ['invalid-input-response'] });
    expect(await isHuman('s', form(), null)).toBe(false);
    expect(await isHuman('s', form('bad'), null)).toBe(false);
    answer({ success: true });
    expect(await isHuman('s', form('good'), '1.2.3.4')).toBe(true);
  });
  it('does not lock people out when the check itself is broken', async () => {
    answer({ success: false, 'error-codes': ['internal-error'] });
    expect(await isHuman('s', form('x'), null)).toBe(true);
    vi.stubGlobal('fetch', async () => { throw new Error('down'); });
    expect(await isHuman('s', form('x'), null)).toBe(true);
    expect(await isHuman(undefined, form(), null)).toBe(true);
  });
});
