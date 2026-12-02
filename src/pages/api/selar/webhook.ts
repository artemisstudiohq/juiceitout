import type { APIRoute } from 'astro';
import { env } from '../../../lib/env';
import { safeEqual } from '../../../lib/auth';
import { parseSelarSale, recordSelarSale } from '../../../lib/selar';
import { inBackground, sendOrderReceived } from '../../../lib/email/mailer';

// Zapier "Webhooks by Zapier → POST" target:
//   https://<site>/api/selar/webhook?key=<SELAR_WEBHOOK_KEY>
export const POST: APIRoute = async ({ request, url, locals }) => {
  const expected = env.SELAR_WEBHOOK_KEY ?? '';
  const given = url.searchParams.get('key') ?? request.headers.get('x-webhook-key') ?? '';
  if (expected.length < 16 || !safeEqual(given, expected)) return new Response('unauthorized', { status: 401 });

  const raw = await request.text();
  let data: Record<string, unknown>;
  try {
    data = (request.headers.get('content-type') ?? '').includes('json')
      ? JSON.parse(raw)
      : Object.fromEntries(new URLSearchParams(raw));
  } catch {
    return new Response('bad body', { status: 400 });
  }
  const sale = parseSelarSale(data);
  await env.DB.prepare("INSERT INTO payment_events (provider, event, reference, payload) VALUES ('selar', 'sale', ?, ?)")
    .bind(sale?.reference ?? null, raw.slice(0, 20000))
    .run();
  if (!sale) return new Response('missing order_id or email', { status: 422 });
  const id = await recordSelarSale(env.DB, sale);
  if (typeof id === 'number') inBackground(locals, sendOrderReceived(env.DB, id));
  if (id === 'other-product') return Response.json({ ok: true, ignored: 'not a Juice It Out product' });
  return Response.json({ ok: true, order: id, duplicate: id === null });
};
