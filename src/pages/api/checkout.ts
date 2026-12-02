import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { getProduct, subscribe } from '../../lib/db';
import { parseCheckout } from '../../lib/orders';
import { initializeTransaction, newReference } from '../../lib/paystack';

const DEFAULT_SLUG = 'ideas-journal';

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  // Any active product in the database can be ordered; the slug only picks which.
  const slug = String(form.get('product') ?? '').trim() || DEFAULT_SLUG;
  const back = (errors: string[]) => {
    const q = new URLSearchParams({ product: slug, error: errors.join(' ') });
    return new Response(null, { status: 303, headers: { Location: `/journal/checkout?${q}` } });
  };

  const parsed = parseCheckout(form);
  if (!parsed.ok) return back(parsed.errors);
  const input = parsed.value;

  const product = await getProduct(env.DB, slug);
  if (!product) return back(['This product is not available right now.']);
  if (product.stock !== null && product.stock < input.quantity)
    return back([product.stock > 0 ? `Only ${product.stock} left in stock.` : 'This product is sold out.']);

  // Prices always come from the database, never from the form.
  const subtotal = product.price_kobo * input.quantity;
  const shipping = 0; // TODO: confirm delivery fees with the team
  const total = subtotal + shipping;
  const reference = newReference();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO orders (reference, customer_name, customer_email, customer_phone, shipping_address,
         shipping_city, shipping_state, notes, subtotal_kobo, shipping_kobo, total_kobo, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(reference, input.name, input.email, input.phone, input.address, input.city, input.state,
      input.notes, subtotal, shipping, total, env.CURRENCY),
    env.DB.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name, unit_price_kobo, quantity)
       VALUES ((SELECT id FROM orders WHERE reference = ?), ?, ?, ?, ?)`,
    ).bind(reference, product.id, product.name, product.price_kobo, input.quantity),
  ]);

  if (input.subscribe) await subscribe(env.DB, input.email, input.name, 'checkout');

  try {
    const { authorization_url } = await initializeTransaction(env.PAYSTACK_SECRET_KEY, {
      email: input.email,
      amountKobo: total,
      reference,
      currency: env.CURRENCY,
      callbackUrl: new URL('/journal/thank-you', env.SITE_URL).toString(),
      metadata: { product: product.slug, quantity: input.quantity },
    });
    return new Response(null, { status: 303, headers: { Location: authorization_url } });
  } catch (err) {
    console.error(err);
    return back(['We could not start the payment. Please try again in a moment.']);
  }
};
