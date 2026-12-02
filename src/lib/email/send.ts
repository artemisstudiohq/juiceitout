/**
 * Sends email through Resend's HTTP API (https://resend.com/docs/api-reference).
 * Swapping provider only means changing this file.
 *
 * Set RESEND_API_KEY to `log` in local development to print emails instead of sending.
 */
export interface EmailConfig {
  apiKey?: string;
  from: string;
  replyTo?: string;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** e.g. List-Unsubscribe */
  headers?: Record<string, string>;
}

export class EmailNotConfigured extends Error {
  constructor() {
    super('Email sending is not set up yet (RESEND_API_KEY is missing).');
  }
}

export const isConfigured = (c: EmailConfig) => Boolean(c.apiKey && c.from);

const API = 'https://api.resend.com';

function payload(c: EmailConfig, m: OutgoingEmail) {
  return {
    from: c.from,
    to: [m.to],
    subject: m.subject,
    html: m.html,
    text: m.text,
    ...(c.replyTo ? { reply_to: c.replyTo } : {}),
    ...(m.headers ? { headers: m.headers } : {}),
  };
}

async function post(c: EmailConfig, path: string, body: unknown): Promise<void> {
  if (c.apiKey === 'log') {
    const list = Array.isArray(body) ? body : [body];
    for (const m of list as { to: string[]; subject: string }[]) console.log(`[email:log] to=${m.to.join(',')} subject=${m.subject}`);
    return;
  }
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { authorization: `Bearer ${c.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`Email provider error ${res.status}: ${detail}`);
  }
}

export async function sendEmail(c: EmailConfig, m: OutgoingEmail): Promise<void> {
  if (!isConfigured(c)) throw new EmailNotConfigured();
  await post(c, '/emails', payload(c, m));
}

/** Up to 100 emails in one request. All succeed or the call throws. */
export async function sendBatch(c: EmailConfig, list: OutgoingEmail[]): Promise<void> {
  if (!isConfigured(c)) throw new EmailNotConfigured();
  if (list.length === 0) return;
  if (list.length > 100) throw new Error('A batch can hold at most 100 emails.');
  await post(c, '/emails/batch', list.map((m) => payload(c, m)));
}
