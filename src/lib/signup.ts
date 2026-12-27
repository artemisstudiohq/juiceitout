/**
 * Joining the newsletter takes two steps: fill in a form, then prove the email address is
 * yours. Until then a person is only in `pending_signups`. Footer sign-ups prove it with the
 * link in the confirmation email (/confirm); Yes Check sign-ups by opening their workbook.
 * Buyers and people added in the dashboard skip this and go straight to `subscribers`.
 */
import { newToken, subscribe } from './db';
import { buildEmail, emailConfig, siteUrl } from './email/mailer';
import { sendEmail } from './email/send';
import type { EmailContent } from './email/template';

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const ago = (t: string) => `strftime('%Y-%m-%dT%H:%M:%fZ','now','-${t}')`;

export type SignupSource = 'newsletter' | 'yes-check';
export const confirmPath = (token: string) => `/confirm?token=${encodeURIComponent(token)}`;

export const CONFIRM_EMAIL = {
  subject: 'Please confirm your email',
  preheader: 'One tap and you’re on the Juice It Out list.',
  reason: 'You’re getting this because someone typed this email address into the sign-up form on juiceitouthub.com.',
  content: (url: string): EmailContent => ({
    theme: 'lime', headline: 'One tap to join', subheadline: '', image: 'none',
    greeting: 'Hey there,',
    body: 'Thanks for signing up to hear from Juice It Out. Tap the button below to confirm this is your email address, and you’re on the list.',
    band: null,
    closing: 'Didn’t sign up? Ignore this email and you won’t hear from us again.',
    button: { text: 'Confirm my email', url }, signoff: 'See you soon.\nThe JIO Team',
  }),
};

/** Saves a sign-up that still has to be confirmed. Returns false when there is nothing to confirm (already on the list). */
export async function requestJoin(db: D1Database, email: string, name: string, source: SignupSource): Promise<boolean> {
  const address = email.trim().toLowerCase();
  const existing = await db.prepare('SELECT status, unsubscribe_token, left_out_at FROM subscribers WHERE email = ?').bind(address)
    .first<{ status: string; unsubscribe_token: string; left_out_at: string | null }>();
  // People who unsubscribed or were left out of sends can come back by confirming; an address that bounced stays off.
  if (existing && existing.status !== 'unsubscribed' && !(existing.status === 'subscribed' && existing.left_out_at)) return false;
  await db.prepare(
    `INSERT INTO pending_signups (email, name, source, token) VALUES (?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET source = excluded.source, created_at = ${NOW},
       name = CASE WHEN excluded.name = '' THEN pending_signups.name ELSE excluded.name END`,
  ).bind(address, name.trim(), source, existing?.unsubscribe_token ?? newToken()).run();
  return true;
}

/**
 * Emails the confirm link: at most once every 10 minutes and 3 times in all per sign-up,
 * so the form can't be used to flood somebody's inbox.
 */
export async function sendConfirmation(db: D1Database, email: string): Promise<void> {
  const p = await db.prepare(
    `UPDATE pending_signups SET email_tried_at = ${NOW}, email_sent_at = NULL
     WHERE email = ? AND sent_count < 3 AND (email_tried_at IS NULL OR email_tried_at < ${ago('10 minutes')})
     RETURNING email, token`,
  ).bind(email.trim().toLowerCase()).first<{ email: string; token: string }>();
  if (!p) return;
  await sendEmail(emailConfig(), buildEmail(p.email, CONFIRM_EMAIL.subject, CONFIRM_EMAIL.preheader,
    CONFIRM_EMAIL.content(siteUrl() + confirmPath(p.token)), { reason: CONFIRM_EMAIL.reason }));
  await db.prepare(`UPDATE pending_signups SET email_sent_at = ${NOW}, sent_count = sent_count + 1 WHERE email = ?`).bind(p.email).run();
}

/**
 * The person showed the address is theirs: move them to the list. `justJoined` is false when a
 * link is opened again. Returns null when the link is unknown, expired, or they have unsubscribed.
 */
export async function confirmJoin(db: D1Database, token: string): Promise<{ email: string; justJoined: boolean } | null> {
  const p = await db.prepare('SELECT email, name, source, token FROM pending_signups WHERE token = ?').bind(token)
    .first<{ email: string; name: string; source: SignupSource; token: string }>();
  if (p) {
    const justJoined = await subscribe(db, p.email, p.name, p.source, p.token);
    // Confirming shows they're real, so they get newsletters again if they had been left out.
    await db.prepare('UPDATE subscribers SET left_out_at = NULL WHERE email = ? AND left_out_at IS NOT NULL').bind(p.email).run();
    await db.prepare('DELETE FROM pending_signups WHERE token = ?').bind(token).run();
    return { email: p.email, justJoined };
  }
  const s = await db.prepare("SELECT email FROM subscribers WHERE unsubscribe_token = ? AND status = 'subscribed'").bind(token).first<{ email: string }>();
  return s ? { email: s.email, justJoined: false } : null;
}

/** Opening the workbook from the email also proves the address. */
export async function confirmJoinByEmail(db: D1Database, email: string): Promise<void> {
  const p = await db.prepare('SELECT token FROM pending_signups WHERE email = ?').bind(email).first<{ token: string }>();
  if (p) await confirmJoin(db, p.token);
}

/** Cron: retry confirmation emails that didn't go out, and forget footer sign-ups nobody confirmed in 30 days. */
export async function processPendingSignups(db: D1Database): Promise<void> {
  await db.prepare(`DELETE FROM pending_signups WHERE source = 'newsletter' AND created_at < ${ago('30 days')}`).run();
  const due = (await db.prepare(
    `SELECT email FROM pending_signups
     WHERE source = 'newsletter' AND email_sent_at IS NULL AND sent_count < 3 AND created_at > ${ago('7 days')}
       AND (email_tried_at < ${ago('30 minutes')} OR (email_tried_at IS NULL AND created_at < ${ago('2 minutes')}))
     ORDER BY created_at LIMIT 10`,
  ).all<{ email: string }>()).results;
  for (const d of due) await sendConfirmation(db, d.email).catch((e) => console.error('confirmation email retry failed', e));
}
