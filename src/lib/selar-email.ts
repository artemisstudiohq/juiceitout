import PostalMime from 'postal-mime';
import { safeEqual } from './auth';
import { sendOrderReceived } from './email/mailer';
import { parseSaleEmail, parseSelarSale, recordSelarSale } from './selar';

/** Handles one email sent to the sales address. Returns what happened, for logs. */
export async function handleSaleEmail(raw: ArrayBuffer | ReadableStream, db: D1Database, key: string | undefined): Promise<string> {
  const email = await PostalMime.parse(raw);
  const fields = parseSaleEmail(email.text ?? '', email.html ?? '');
  if (!key || key.length < 16 || !safeEqual(fields.key ?? '', key)) return 'rejected: wrong or missing key';
  delete fields.key;
  const sale = parseSelarSale(fields);
  await db
    .prepare("INSERT INTO payment_events (provider, event, reference, payload) VALUES ('selar', 'sale-email', ?, ?)")
    .bind(sale?.reference ?? null, JSON.stringify(fields).slice(0, 20000))
    .run();
  if (!sale) return 'rejected: missing order_id or email';
  const id = await recordSelarSale(db, sale);
  if (typeof id === 'number') {
    // Same "we've received your order" email as a website checkout. A failed send never loses the sale.
    await sendOrderReceived(db, id).catch((e) => console.error('order email failed', e));
  }
  return id === 'other-product' ? 'ignored: other product' : id === null ? 'duplicate' : `saved order ${id}`;
}
