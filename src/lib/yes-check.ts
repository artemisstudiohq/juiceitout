/**
 * The Yes Check workbook: sign-ups from /yes-check, the email that delivers it,
 * and counting who opened it. Each person gets their own link
 * (/yes-check/workbook?t=…), which is how downloads are tracked.
 */
import { newToken } from './db';
import { buildEmail, emailConfig, siteUrl } from './email/mailer';
import { YES_CHECK_EMAIL } from './email/presets';
import { sendEmail } from './email/send';
import type { EmailContent } from './email/template';
import { confirmJoinByEmail, requestJoin } from './signup';
import { getContent } from './site-content';
import { YES_CHECK_PAGE } from '../data/yes-check';

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const ago = (t: string) => `strftime('%Y-%m-%dT%H:%M:%fZ','now','-${t}')`;

export const WORKBOOK_ASSET = '/files/the-yes-check-workbook.pdf';
export const WORKBOOK_FILENAME = 'The Yes Check - Workbook.pdf';
export const workbookPath = (token: string) => `/yes-check/workbook?t=${encodeURIComponent(token)}`;

export const PAGE_KEY = 'yes-check-page';
export const EMAIL_KEY = 'yes-check-email';
export const getPageText = (db: D1Database) => getContent(db, PAGE_KEY, YES_CHECK_PAGE);
export const getEmailText = (db: D1Database) => getContent(db, EMAIL_KEY, YES_CHECK_EMAIL);

/** The email always needs its button, so an emptied button text falls back to the default. */
export const withWorkbookLink = (c: EmailContent, url: string): EmailContent => ({
  ...c, button: { text: c.button?.text || YES_CHECK_EMAIL.content.button!.text, url },
});

/** Saves the sign-up. They join the newsletter list when they open the workbook from the email. Safe to repeat. */
export async function signUp(db: D1Database, email: string, name: string): Promise<void> {
  await requestJoin(db, email, name, 'yes-check');
  await db.prepare(
    `INSERT INTO yes_check_signups (email, name, token) VALUES (?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET name = excluded.name`,
  ).bind(email.toLowerCase(), name, newToken()).run();
}

/**
 * Emails the workbook link. Someone who signs up again gets it again, but at most
 * once every 10 minutes, so the form can't be used to flood an inbox.
 */
export async function sendWorkbook(db: D1Database, email: string): Promise<void> {
  const s = await db.prepare(
    `UPDATE yes_check_signups SET email_tried_at = ${NOW}, email_sent_at = NULL
     WHERE email = ? AND (email_tried_at IS NULL OR email_tried_at < ${ago('10 minutes')})
     RETURNING email, name, token`,
  ).bind(email).first<{ email: string; name: string; token: string }>();
  if (!s) return;
  // A pending sign-up's token becomes the subscriber's, so the unsubscribe link keeps working after they join.
  const sub = await db.prepare('SELECT unsubscribe_token FROM subscribers WHERE email = ?1 UNION ALL SELECT token FROM pending_signups WHERE email = ?1 LIMIT 1')
    .bind(email).first<{ unsubscribe_token: string }>();
  const m = await getEmailText(db);
  await sendEmail(emailConfig(), buildEmail(s.email, m.subject, m.preheader, withWorkbookLink(m.content, siteUrl() + workbookPath(s.token)), {
    name: s.name, token: sub?.unsubscribe_token, reason: 'You’re getting this because you asked for The Yes Check, which comes with the Juice It Out newsletter.',
  }));
  await db.prepare(`UPDATE yes_check_signups SET email_sent_at = ${NOW} WHERE email = ?`).bind(email).run();
}

/** Cron: try again for people whose email didn't go out (e.g. the daily sending limit was reached). */
export async function retryWorkbookEmails(db: D1Database): Promise<void> {
  const due = (await db.prepare(
    `SELECT email FROM yes_check_signups
     WHERE email_sent_at IS NULL AND created_at > ${ago('7 days')}
       AND (email_tried_at < ${ago('30 minutes')} OR (email_tried_at IS NULL AND created_at < ${ago('2 minutes')}))
     ORDER BY created_at LIMIT 10`,
  ).all<{ email: string }>()).results;
  for (const d of due) await sendWorkbook(db, d.email).catch((e) => console.error('workbook email retry failed', e));
}

/** Link previews and mail scanners that say what they are; they shouldn't count as a person. */
export const looksLikeBot = (ua: string | null) => !ua || /bot\b|crawl|spider|preview|scanner|facebookexternalhit|whatsapp|slack|curl|wget|python/i.test(ua);

/**
 * Checks the personal link and, when `count` is true, records the download and adds the
 * person to the newsletter list (opening the link shows the email address is theirs). PDF viewers can
 * ask for the file twice in a row, so requests within a minute count as one.
 */
export async function openWorkbook(db: D1Database, token: string, count: boolean): Promise<boolean> {
  const row = await db.prepare('SELECT id, email FROM yes_check_signups WHERE token = ?').bind(token).first<{ id: number; email: string }>();
  if (!row) return false;
  if (count) {
    await db.prepare(
      `UPDATE yes_check_signups SET download_count = download_count + 1, last_download_at = ${NOW},
         first_download_at = COALESCE(first_download_at, ${NOW})
       WHERE id = ? AND (last_download_at IS NULL OR last_download_at < ${ago('1 minute')})`,
    ).bind(row.id).run();
    await confirmJoinByEmail(db, row.email);
  }
  return true;
}
