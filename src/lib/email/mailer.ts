/**
 * Everything that sends email: campaign queue, welcome email and order emails.
 * Campaigns are queued in campaign_sends and sent in batches of 100, by the
 * "Send" button and then by the every-minute cron in src/worker.ts.
 */
import { env } from '../env';
import { renderEmail, renderText, type EmailContent } from './template';
import { WELCOME, newPostEmail, orderDeliveredEmail, orderReceivedEmail, type OrderForEmail } from './presets';
import { sendBatch, sendEmail, type EmailConfig, type OutgoingEmail } from './send';

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export const BATCH = 100;

export const emailConfig = (): EmailConfig => ({
  apiKey: env.RESEND_API_KEY,
  from: env.EMAIL_FROM || 'Juice It Out <hello@juiceitouthub.com>',
  replyTo: env.EMAIL_REPLY_TO || 'community@juiceitouthub.com',
});
export const siteUrl = () => (env.SITE_URL || 'https://juiceitout.workers.dev').replace(/\/$/, '');
export const unsubscribeUrl = (token: string) => `${siteUrl()}/unsubscribe?token=${encodeURIComponent(token)}`;

export function buildEmail(
  to: string,
  subject: string,
  preheader: string,
  content: EmailContent,
  person: { name?: string; token?: string; reason?: string },
): OutgoingEmail {
  const opts = {
    siteUrl: siteUrl(), preheader, name: person.name,
    unsubscribeUrl: person.token ? unsubscribeUrl(person.token) : undefined,
    reason: person.reason,
  };
  return {
    to, subject,
    html: renderEmail(content, opts),
    text: renderText(content, opts),
    // Both headers together give Gmail and Yahoo their one-tap "Unsubscribe" (RFC 8058); it POSTs to the same page.
    headers: opts.unsubscribeUrl
      ? { 'List-Unsubscribe': `<${opts.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
      : undefined,
  };
}

/** Run work after the response is sent when the platform allows it. */
export function inBackground(locals: unknown, work: Promise<unknown>) {
  const ctx = (locals as { cfContext?: ExecutionContext } | undefined)?.cfContext;
  const safe = work.catch((e) => console.error('background email failed', e));
  if (ctx?.waitUntil) ctx.waitUntil(safe);
  return safe;
}

// ---------- Automatic emails ----------

/** For applyTransaction: send the order confirmation without holding up the response. */
export const confirmationSender = (db: D1Database, locals: unknown) => (orderId: number) => {
  inBackground(locals, sendOrderReceived(db, orderId));
  return Promise.resolve();
};

export async function sendWelcome(db: D1Database, email: string): Promise<void> {
  const s = await db.prepare(
    `UPDATE subscribers SET welcomed_at = ${NOW} WHERE email = ? AND status = 'subscribed' AND welcomed_at IS NULL
     RETURNING email, name, unsubscribe_token`,
  ).bind(email).first<{ email: string; name: string; unsubscribe_token: string }>();
  if (!s) return; // already welcomed, or not subscribed
  try {
    await sendEmail(emailConfig(), buildEmail(s.email, WELCOME.subject, WELCOME.preheader, WELCOME.content, { name: s.name, token: s.unsubscribe_token }));
  } catch (e) {
    await db.prepare('UPDATE subscribers SET welcomed_at = NULL WHERE email = ?').bind(email).run();
    throw e;
  }
}

async function loadOrder(db: D1Database, id: number) {
  const o = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderForEmail & { id: number; customer_email: string }>();
  if (!o) return null;
  o.items = (await db.prepare('SELECT product_name, quantity, unit_price_kobo FROM order_items WHERE order_id = ?').bind(id)
    .all<OrderForEmail['items'][number]>()).results;
  return o;
}

const ORDER_REASON = 'You’re getting this because you ordered from Juice It Out.';

/** "We've received your order" — once per order, after payment is confirmed. */
export async function sendOrderReceived(db: D1Database, orderId: number): Promise<void> {
  const claimed = await db.prepare(`UPDATE orders SET received_email_at = ${NOW} WHERE id = ? AND received_email_at IS NULL`).bind(orderId).run();
  if (!claimed.meta.changes) return;
  const o = await loadOrder(db, orderId);
  if (!o) return;
  const m = orderReceivedEmail(o);
  try {
    await sendEmail(emailConfig(), buildEmail(o.customer_email, m.subject, m.preheader, m.content, { name: o.customer_name, reason: ORDER_REASON }));
  } catch (e) {
    await db.prepare('UPDATE orders SET received_email_at = NULL WHERE id = ?').bind(orderId).run();
    throw e;
  }
}

/** "Your order has been delivered" — sent from the order page. */
export async function sendOrderDelivered(db: D1Database, orderId: number): Promise<void> {
  const o = await loadOrder(db, orderId);
  if (!o) return;
  const m = orderDeliveredEmail(o);
  await sendEmail(emailConfig(), buildEmail(o.customer_email, m.subject, m.preheader, m.content, { name: o.customer_name, reason: ORDER_REASON }));
  await db.prepare(`UPDATE orders SET delivered_email_at = ${NOW} WHERE id = ?`).bind(orderId).run();
}

// ---------- Campaigns ----------

export interface CampaignRow {
  id: number; subject: string; preheader: string; content_json: string; audience: string; status: string;
  scheduled_at: string | null; sent_at: string | null; sent_count: number; failed_count: number; error: string | null;
  created_at: string; updated_at: string | null;
}

export const BUYER_EMAILS = "SELECT lower(customer_email) FROM orders WHERE status IN ('paid','fulfilled')";
/** A buyer has a paid order, or was marked as a buyer in the dashboard. */
export const IS_BUYER = `(s.is_buyer = 1 OR s.email IN (${BUYER_EMAILS}))`;

export const AUDIENCES: Record<string, { label: string; where: string }> = {
  all: { label: 'Everyone (subscribers and buyers)', where: '1 = 1' },
  newsletter: { label: 'Subscribers who haven’t bought yet', where: `NOT (${IS_BUYER})` },
  buyers: { label: 'People who have bought', where: IS_BUYER },
};

/** Can get campaigns: on the list, and not left out of all emails from the Subscribers page. */
export const CAN_RECEIVE = "(s.status = 'subscribed' AND s.left_out_at IS NULL)";

/** People left out of campaign ?1 (chosen in the campaign editor). */
const NOT_LEFT_OUT = 's.id NOT IN (SELECT subscriber_id FROM campaign_exclusions WHERE campaign_id = ?1)';

/** How many people an audience has; with a campaign id, without the people left out of it. */
export async function audienceCount(db: D1Database, audience: string, campaignId?: number): Promise<number> {
  const a = AUDIENCES[audience] ?? AUDIENCES.all;
  const sql = `SELECT COUNT(*) AS n FROM subscribers s WHERE ${CAN_RECEIVE} AND ${a.where}`;
  const stmt = campaignId === undefined ? db.prepare(sql) : db.prepare(`${sql} AND ${NOT_LEFT_OUT}`).bind(campaignId);
  return (await stmt.first<{ n: number }>())?.n ?? 0;
}

export interface Person { id: number; email: string; name: string; active: number; buyer: number }
const PERSON = `s.id, s.email, s.name, ${CAN_RECEIVE} AS active, ${IS_BUYER} AS buyer`;

/** People who can still get campaigns, by part of their name or email. */
export async function searchPeople(db: D1Database, q: string): Promise<Person[]> {
  return (await db.prepare(
    `SELECT ${PERSON} FROM subscribers s
     WHERE ${CAN_RECEIVE} AND (instr(lower(s.email), lower(?1)) OR instr(lower(s.name), lower(?1)))
     ORDER BY s.name = '', s.name, s.email LIMIT 8`,
  ).bind(q).all<Person>()).results;
}

export async function leftOut(db: D1Database, campaignId: number): Promise<Person[]> {
  return (await db.prepare(
    `SELECT ${PERSON} FROM campaign_exclusions x JOIN subscribers s ON s.id = x.subscriber_id WHERE x.campaign_id = ? ORDER BY s.name = '', s.name, s.email`,
  ).bind(campaignId).all<Person>()).results;
}

/** Replace the people left out of a campaign. Ids that aren't on the list are ignored. */
export async function setLeftOut(db: D1Database, campaignId: number, ids: number[]): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM campaign_exclusions WHERE campaign_id = ?').bind(campaignId),
    db.prepare('INSERT INTO campaign_exclusions (campaign_id, subscriber_id) SELECT ?1, id FROM subscribers WHERE id IN (SELECT value FROM json_each(?2))')
      .bind(campaignId, JSON.stringify(ids)),
  ]);
}

/** Queue everyone in the audience, except people left out of this campaign, and mark the campaign as sending. Idempotent. */
export async function startCampaign(db: D1Database, id: number): Promise<number> {
  const c = await db.prepare('SELECT audience FROM campaigns WHERE id = ?').bind(id).first<{ audience: string }>();
  if (!c) return 0;
  const a = AUDIENCES[c.audience] ?? AUDIENCES.all;
  await db.batch([
    db.prepare(
      `INSERT OR IGNORE INTO campaign_sends (campaign_id, subscriber_id, status)
       SELECT ?1, s.id, 'queued' FROM subscribers s WHERE ${CAN_RECEIVE} AND ${a.where} AND ${NOT_LEFT_OUT}`,
    ).bind(id),
    db.prepare(`UPDATE campaigns SET status = 'sending', error = NULL, updated_at = ${NOW} WHERE id = ?`).bind(id),
  ]);
  const q = await db.prepare("SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id = ? AND status = 'queued'").bind(id).first<{ n: number }>();
  return q?.n ?? 0;
}

/** Send one batch of a sending campaign. Returns how many were sent (0 when finished or failed). */
export async function sendCampaignBatch(db: D1Database, id: number): Promise<number> {
  const c = await db.prepare("SELECT * FROM campaigns WHERE id = ? AND status = 'sending'").bind(id).first<CampaignRow>();
  if (!c) return 0;
  // Claim a batch so the cron and the Send button never send the same email twice.
  const claimed = (await db.prepare(
    `UPDATE campaign_sends SET status = 'sending', claimed_at = ${NOW}
     WHERE campaign_id = ?1 AND status = 'queued' AND subscriber_id IN (
       SELECT subscriber_id FROM campaign_sends WHERE campaign_id = ?1 AND status = 'queued' LIMIT ${BATCH})
     RETURNING subscriber_id`,
  ).bind(id).all<{ subscriber_id: number }>()).results;

  if (claimed.length === 0) {
    const busy = await db.prepare("SELECT COUNT(*) AS n FROM campaign_sends WHERE campaign_id = ? AND status = 'sending'").bind(id).first<{ n: number }>();
    if (!busy?.n) await db.prepare(`UPDATE campaigns SET status = 'sent', sent_at = ${NOW}, updated_at = ${NOW} WHERE id = ? AND status = 'sending'`).bind(id).run();
    return 0;
  }

  const ids = claimed.map((r) => r.subscriber_id);
  const marks = ids.map(() => '?').join(',');
  const people = (await db.prepare(`SELECT s.id, s.email, s.name, s.unsubscribe_token, ${CAN_RECEIVE} AS active FROM subscribers s WHERE s.id IN (${marks})`).bind(...ids)
    .all<{ id: number; email: string; name: string; unsubscribe_token: string; active: number }>()).results;
  const active = people.filter((p) => p.active);
  const skipped = ids.filter((i) => !active.some((p) => p.id === i));
  const content = JSON.parse(c.content_json) as EmailContent;

  try {
    await sendBatch(emailConfig(), active.map((p) => buildEmail(p.email, c.subject, c.preheader, content, { name: p.name, token: p.unsubscribe_token })));
  } catch (e) {
    // Put the batch back and pause the campaign; "Resume sending" retries it.
    await db.batch([
      db.prepare(`UPDATE campaign_sends SET status = 'queued', claimed_at = NULL WHERE campaign_id = ? AND subscriber_id IN (${marks})`).bind(id, ...ids),
      db.prepare(`UPDATE campaigns SET status = 'failed', error = ?, updated_at = ${NOW} WHERE id = ?`).bind(String((e as Error).message).slice(0, 500), id),
    ]);
    return 0;
  }
  const activeIds = active.map((p) => p.id);
  const stmts = [
    db.prepare(`UPDATE campaigns SET sent_count = sent_count + ?, updated_at = ${NOW} WHERE id = ?`).bind(activeIds.length, id),
  ];
  if (activeIds.length) stmts.push(db.prepare(`UPDATE campaign_sends SET status = 'sent', sent_at = ${NOW} WHERE campaign_id = ? AND subscriber_id IN (${activeIds.map(() => '?').join(',')})`).bind(id, ...activeIds));
  if (skipped.length) stmts.push(db.prepare(`UPDATE campaign_sends SET status = 'skipped' WHERE campaign_id = ? AND subscriber_id IN (${skipped.map(() => '?').join(',')})`).bind(id, ...skipped));
  await db.batch(stmts);
  return activeIds.length;
}

/** Cron: start scheduled campaigns that are due, retry stuck batches, and send up to `maxBatches` batches. */
export async function processEmailQueue(db: D1Database, maxBatches = 5): Promise<void> {
  await announceNewPosts(db);
  const due = (await db.prepare(`SELECT id FROM campaigns WHERE status = 'scheduled' AND scheduled_at <= ${NOW}`).all<{ id: number }>()).results;
  for (const d of due) await startCampaign(db, d.id);
  await db.prepare(
    `UPDATE campaign_sends SET status = 'queued', claimed_at = NULL
     WHERE status = 'sending' AND claimed_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-10 minutes')`,
  ).run();
  let left = maxBatches;
  const sending = (await db.prepare("SELECT id FROM campaigns WHERE status = 'sending' ORDER BY updated_at").all<{ id: number }>()).results;
  for (const s of sending) {
    while (left > 0) {
      left--;
      if ((await sendCampaignBatch(db, s.id)) === 0) break;
    }
  }
}

/**
 * New blog posts: once a post is live (published now, or its scheduled time has passed) and
 * "email subscribers" is ticked, create a campaign to everyone with the post's title, excerpt,
 * thumbnail and a link, and start sending it. Each post is announced at most once.
 */
export async function announceNewPosts(db: D1Database): Promise<number> {
  const due = (await db.prepare(
    `SELECT id, slug, title, excerpt, cover_key, banner_key FROM posts
     WHERE status = 'published' AND published_at <= ${NOW} AND email_subscribers = 1 AND emailed_at IS NULL LIMIT 3`,
  ).all<{ id: number; slug: string; title: string; excerpt: string; cover_key: string | null; banner_key: string | null }>()).results;
  let started = 0;
  for (const p of due) {
    const claimed = await db.prepare(`UPDATE posts SET emailed_at = ${NOW} WHERE id = ? AND emailed_at IS NULL`).bind(p.id).run();
    if (!claimed.meta.changes) continue;
    const m = newPostEmail(p);
    const row = await db.prepare(
      `INSERT INTO campaigns (subject, preheader, content_json, audience, status, updated_at) VALUES (?, ?, ?, 'all', 'draft', ${NOW}) RETURNING id`,
    ).bind(m.subject, m.preheader, JSON.stringify(m.content)).first<{ id: number }>();
    if (!row) continue;
    if ((await audienceCount(db, 'all')) === 0) {
      await db.prepare(`UPDATE campaigns SET status = 'sent', sent_at = ${NOW}, error = 'Nobody on the list yet.' WHERE id = ?`).bind(row.id).run();
      continue;
    }
    await startCampaign(db, row.id);
    started++;
  }
  return started;
}
