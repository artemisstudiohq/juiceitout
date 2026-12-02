import type { PaystackTransaction } from './paystack';

export interface CheckoutInput {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  notes: string;
  quantity: number;
  subscribe: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_QTY = 20;

export function parseCheckout(form: FormData): { ok: true; value: CheckoutInput } | { ok: false; errors: string[] } {
  const s = (k: string) => String(form.get(k) ?? '').trim();
  const quantity = Number.parseInt(s('quantity') || '1', 10);
  const v: CheckoutInput = {
    name: s('name'),
    email: s('email').toLowerCase(),
    phone: s('phone'),
    address: s('address'),
    city: s('city'),
    state: s('state'),
    notes: s('notes').slice(0, 1000),
    quantity,
    subscribe: form.get('subscribe') === 'on',
  };
  const errors: string[] = [];
  if (!v.name) errors.push('Please enter your name.');
  if (!EMAIL_RE.test(v.email)) errors.push('Please enter a valid email address.');
  if (!v.phone) errors.push('Please enter a phone number.');
  if (!v.address || !v.city || !v.state) errors.push('Please enter your full delivery address.');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY)
    errors.push(`Quantity must be between 1 and ${MAX_QTY}.`);
  return errors.length ? { ok: false, errors } : { ok: true, value: v };
}

/**
 * Apply a verified Paystack transaction to its order. Idempotent: only a
 * pending order moves, and only if amount and currency match what we charged.
 * Returns the order's resulting status.
 */
export async function applyTransaction(
  db: D1Database,
  txn: PaystackTransaction,
  /** Runs once, for the request that marked the order paid (e.g. to send the confirmation email). */
  onPaid?: (orderId: number) => Promise<unknown>,
): Promise<string | null> {
  const order = await db
    .prepare('SELECT id, status, total_kobo, currency FROM orders WHERE reference = ?')
    .bind(txn.reference)
    .first<{ id: number; status: string; total_kobo: number; currency: string }>();
  if (!order) return null;
  if (order.status !== 'pending') return order.status;

  if (txn.status === 'success') {
    if (txn.amount !== order.total_kobo || txn.currency !== order.currency) {
      // Amount mismatch: leave pending for manual review rather than marking paid.
      console.error('Paystack amount mismatch', { reference: txn.reference, txn: txn.amount, order: order.total_kobo });
      return order.status;
    }
    const res = await db
      .prepare(
        `UPDATE orders SET status = 'paid', paystack_txn_id = ?, paid_at = ?,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(String(txn.id), txn.paid_at ?? new Date().toISOString(), order.id)
      .run();
    if (res.meta.changes === 0) return 'paid'; // another request (webhook vs redirect) won the race
    // Only the request that moved the order to paid decrements stock.
    await db
      .prepare(
        `UPDATE products SET stock = MAX(0, stock - (
           SELECT quantity FROM order_items WHERE order_items.order_id = ?1 AND order_items.product_id = products.id))
         WHERE stock IS NOT NULL AND id IN (SELECT product_id FROM order_items WHERE order_id = ?1)`,
      )
      .bind(order.id)
      .run();
    if (onPaid) await onPaid(order.id).catch((e) => console.error('onPaid failed', e));
    return 'paid';
  }

  if (txn.status === 'failed' || txn.status === 'abandoned') {
    await db
      .prepare(
        `UPDATE orders SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(txn.status, order.id)
      .run();
    return txn.status;
  }
  return order.status;
}
