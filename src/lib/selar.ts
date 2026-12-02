/**
 * Selar sales arrive from a Zapier "New Sale in Selar" zap that POSTs to
 * /api/selar/webhook. Zapier lets the owner map fields to any names, so we
 * accept a few common spellings and keep the raw payload for audit.
 */
import { subscribe } from './db';
export interface SelarSale {
  reference: string;
  product: string;
  quantity: number;
  totalKobo: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
}

const pick = (o: Record<string, unknown>, ...keys: string[]) => {
  for (const k of keys) {
    const v = o[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
};

/** "₦25,000.00", "NGN 25000", "25000" -> kobo. Returns 0 when unreadable. */
export function nairaToKobo(v: string): number {
  const n = Number(v.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

export function parseSelarSale(o: Record<string, unknown>): SelarSale | null {
  const reference = pick(o, 'order_id', 'reference', 'transaction_id', 'id');
  const email = pick(o, 'email', 'customer_email', 'buyer_email').toLowerCase();
  if (!reference || !/^[^@\s]+@[^@\s]+$/.test(email)) return null;
  const qty = Math.trunc(Number(pick(o, 'quantity', 'qty') || 1));
  return {
    // A Selar receipt link (https://selar.com/receipt/ABC123...) becomes just its code, so order numbers stay short.
    reference: `SELAR-${(reference.match(/receipt\/([A-Za-z0-9]+)/)?.[1] ?? reference).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60)}`,
    product: pick(o, 'product_slug', 'product', 'product_name', 'item'),
    quantity: qty > 0 && qty <= 100 ? qty : 1,
    totalKobo: nairaToKobo(pick(o, 'amount', 'total', 'price')),
    name: pick(o, 'name', 'customer_name', 'buyer_name', 'full_name').slice(0, 120) || email,
    email,
    phone: pick(o, 'phone', 'customer_phone', 'phone_number').slice(0, 40),
    address: pick(o, 'address', 'shipping_address').slice(0, 300),
    city: pick(o, 'city').slice(0, 80),
    state: pick(o, 'state').slice(0, 80),
  };
}

/** Saves a paid order once per Selar reference. Returns the order id, null if it was already saved, or 'other-product' for a sale that isn't one of ours. */
export async function recordSelarSale(db: D1Database, s: SelarSale): Promise<number | null | 'other-product'> {
  // Only Juice It Out products: the Selar account may sell other things too.
  const rows = (await db.prepare('SELECT id, slug, name, price_kobo FROM products').all<{ id: number; slug: string; name: string; price_kobo: number }>()).results;
  const product = matchProduct(s.product, rows);
  if (!product) return 'other-product';
  const total = s.totalKobo || product.price_kobo * s.quantity;
  const unit = Math.round(total / s.quantity);
  const row = await db
    .prepare(
      `INSERT INTO orders (reference, status, customer_name, customer_email, customer_phone, shipping_address, shipping_city, shipping_state,
         notes, subtotal_kobo, total_kobo, paid_at)
       VALUES (?, 'paid', ?, ?, ?, ?, ?, ?, 'Paid on Selar', ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ON CONFLICT(reference) DO NOTHING RETURNING id`,
    )
    .bind(s.reference, s.name, s.email, s.phone, s.address, s.city, s.state, total, total)
    .first<{ id: number }>();
  if (!row) return null;
  await db
    .prepare('INSERT INTO order_items (order_id, product_id, product_name, unit_price_kobo, quantity) VALUES (?, ?, ?, ?, ?)')
    .bind(row.id, product.id, product.name, unit, s.quantity)
    .run();
  // Buyers join the email list so campaigns and blog emails reach them (they can unsubscribe from any email).
  await subscribe(db, s.email, s.name, 'selar');
  await db.prepare('UPDATE subscribers SET is_buyer = 1 WHERE email = ?').bind(s.email).run();
  return row.id;
}

const norm = (v: string) => ` ${v.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** "JIO Ideas Journal", "Juice It Out – Ideas Journal (Hardcover)" or "ideas-journal" all match the Ideas Journal. */
export function matchProduct<T extends { slug: string; name: string }>(title: string, rows: T[]): T | null {
  if (!title.trim()) return null;
  const t = norm(title);
  for (const r of rows) {
    const core = norm(r.name.replace(/^\s*jio\b[\s-]*/i, ''));
    if (t === norm(r.slug) || t.includes(norm(r.slug.replace(/-/g, ' '))) || t.includes(core)) return r;
  }
  return null;
}

/**
 * Free route (no Zapier webhooks): an "Email by Zapier" step sends each sale to
 * sales@<domain> as lines like "order_id: 123". Cloudflare Email Routing hands
 * that address to this Worker. HTML bodies are flattened to text first.
 */
export function parseSaleEmail(text: string, html = ''): Record<string, string> {
  const body = text.trim()
    ? text
    : html.replace(/<br\s*\/?>|<\/(p|div|tr|li)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  const out: Record<string, string> = {};
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^\s*([a-z_]+)\s*:\s*(.*?)\s*$/i);
    if (m && !(m[1].toLowerCase() in out)) out[m[1].toLowerCase()] = m[2];
  }
  return out;
}
