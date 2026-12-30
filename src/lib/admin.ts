/** Small helpers shared by the admin dashboard pages. */

export const TIME_ZONE = 'Africa/Lagos';

export function fmtDate(iso: string | null | undefined, withTime = true): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    timeZone: TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  });
}

/** ISO UTC -> value for <input type="datetime-local"> in Lagos time (UTC+1, no DST). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 60 * 60 * 1000);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 16);
}

/** <input type="datetime-local"> value in Lagos time -> ISO UTC, or null when empty/invalid. */
export function fromLocalInput(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return null;
  const d = new Date(`${s}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export const ORDER_STATUS: Record<string, { label: string; tone: string; hint: string }> = {
  pending: { label: 'Awaiting payment', tone: 'grey', hint: 'Checkout started, payment not confirmed yet.' },
  paid: { label: 'Paid · to ship', tone: 'lime', hint: 'Paid. Pack it and mark it as shipped.' },
  fulfilled: { label: 'Shipped', tone: 'green', hint: 'Sent to the customer.' },
  failed: { label: 'Payment failed', tone: 'red', hint: 'The payment was declined.' },
  abandoned: { label: 'Abandoned', tone: 'grey', hint: 'The customer left checkout without paying.' },
  cancelled: { label: 'Cancelled', tone: 'grey', hint: 'Cancelled from the dashboard.' },
  refunded: { label: 'Refunded', tone: 'orange', hint: 'Money returned to the customer.' },
};

/** Which manual status changes the dashboard allows from each status. */
export const ORDER_TRANSITIONS: Record<string, string[]> = {
  pending: ['cancelled'],
  paid: ['fulfilled', 'refunded'],
  fulfilled: ['paid', 'refunded'],
  abandoned: ['cancelled'],
  failed: ['cancelled'],
  cancelled: [],
  refunded: [],
};

/** Fixed flash messages, shown from ?ok=<code> / ?err=<code> after a form post. */
const FLASH: Record<string, string> = {
  saved: 'Saved.',
  shipped: 'Marked as shipped.',
  status: 'Order status updated.',
  reset: 'The original text is back.',
  published: 'Published. It is live on the site now.',
  scheduled: 'Scheduled. It goes live at the time you set.',
  draft: 'Saved as a draft. It is not on the site.',
  deleted: 'Deleted.',
  replied: 'Reply posted. It is on the blog now.',
  'comment-shown': 'The comment is on the blog.',
  'comment-hidden': 'The comment is off the blog. You can find it under Hidden.',
  created: 'Created.',
  password: 'Password changed.',
  invited: 'Account created. Share the email and temporary password with them.',
  'bad-status': 'That status change is not allowed for this order.',
  'not-found': 'That item no longer exists.',
  'slug-taken': 'Another post already uses that web address. Change the address and save again.',
  'missing-title': 'Please give the post a title.',
  'missing-message': 'Please write the banner message.',
  'missing-quote': 'Please add the person’s name and what they said.',
  'bad-photo': 'Photos must be JPG, PNG, WebP or GIF and under 5 MB.',
  'bad-link': 'Links must start with https:// or /.',
  'bad-image': 'Cover images must be JPG, PNG, WebP or GIF and under 5 MB.',
  'bad-dates': 'The end time must be after the start time.',
  'last-owner': 'You can’t remove the only owner.',
  emailed: 'Email sent.',
  'email-off': 'Emails can’t be sent yet: the email service isn’t connected. Add your Resend key in Cloudflare (RESEND_API_KEY) to turn it on.',
  'email-failed': 'The email couldn’t be sent. Try again in a minute.',
  'test-sent': 'Test email sent. Check your inbox (and the spam folder, just in case).',
  'campaign-started': 'Sending has started. You can leave this page: it carries on by itself.',
  'campaign-scheduled': 'Scheduled. It will send at the time you set.',
  'campaign-unscheduled': 'Schedule cancelled. The campaign is a draft again.',
  'campaign-resumed': 'Sending again.',
  'missing-subject': 'Please add a subject line.',
  'bad-schedule': 'Pick a time in the future to send it.',
  'no-audience': 'There’s no one to send to: that list is empty, or everyone on it is left out.',
  'locked': 'This campaign has already been sent, so it can’t be changed. Duplicate it to send something similar.',
};
export function flash(url: URL): { ok?: string; err?: string } {
  const ok = url.searchParams.get('ok');
  const err = url.searchParams.get('err');
  return { ok: ok ? FLASH[ok] : undefined, err: err ? FLASH[err] : undefined };
}

/** Only allow redirects back into the dashboard. */
export function safeNext(v: string | null | undefined): string {
  const s = String(v ?? '');
  return /^\/admin(\/|$|\?)/.test(s) && !s.startsWith('//') ? s : '/admin';
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const str = (form: FormData, k: string, max = 500) => String(form.get(k) ?? '').trim().slice(0, max);

/** Quote a value for CSV (and stop spreadsheet formula injection). */
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const csvRow = (cells: unknown[]) => cells.map(csvCell).join(',') + '\r\n';
