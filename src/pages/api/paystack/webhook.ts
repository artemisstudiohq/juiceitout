import type { APIRoute } from 'astro';
import { env } from '../../../lib/env';
import { applyTransaction } from '../../../lib/orders';
import { verifyTransaction, verifyWebhookSignature } from '../../../lib/paystack';
import { confirmationSender } from '../../../lib/email/mailer';

// Set this URL as the webhook in the Paystack dashboard:
//   https://<site>/api/paystack/webhook
export const POST: APIRoute = async ({ request, locals }) => {
  const raw = await request.text();
  const ok = await verifyWebhookSignature(env.PAYSTACK_SECRET_KEY, raw, request.headers.get('x-paystack-signature'));
  if (!ok) return new Response('invalid signature', { status: 401 });

  const event = JSON.parse(raw) as { event: string; data?: { reference?: string } };
  const reference = event.data?.reference ?? null;
  await env.DB.prepare('INSERT INTO payment_events (event, reference, payload) VALUES (?, ?, ?)')
    .bind(event.event, reference, raw)
    .run();

  if (event.event === 'charge.success' && reference) {
    // Re-verify with Paystack rather than trusting the payload's fields.
    const txn = await verifyTransaction(env.PAYSTACK_SECRET_KEY, reference);
    await applyTransaction(env.DB, txn, confirmationSender(env.DB, locals));
  }
  return new Response('ok');
};
