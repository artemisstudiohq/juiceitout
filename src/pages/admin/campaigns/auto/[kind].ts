import type { APIRoute } from 'astro';
import { env } from '../../../../lib/env';
import { CONFIRM_EMAIL } from '../../../../lib/signup';
import { getEmailText } from '../../../../lib/yes-check';
import { renderEmail } from '../../../../lib/email/template';
import { WELCOME, orderDeliveredEmail, orderReceivedEmail, type OrderForEmail } from '../../../../lib/email/presets';

// Preview of the automatic emails with a sample order (admins only).
const SAMPLE: OrderForEmail = {
  reference: 'JIO-SAMPLE-1234',
  customer_name: 'Ada Lovelace',
  shipping_address: '12 Admiralty Way',
  shipping_city: 'Lekki',
  shipping_state: 'Lagos',
  total_kobo: 3350000,
  tracking_info: 'GIG Logistics, 88213407',
  items: [
    { product_name: 'JIO Ideas Journal', quantity: 1, unit_price_kobo: 3000000 },
    { product_name: 'JIO Pocket Buddy', quantity: 1, unit_price_kobo: 350000 },
  ],
};

export const GET: APIRoute = async ({ params, url }) => {
  const kind = params.kind;
  if (kind === 'confirm') {
    const html = renderEmail(CONFIRM_EMAIL.content('/confirm'), { siteUrl: url.origin, preheader: CONFIRM_EMAIL.preheader, reason: CONFIRM_EMAIL.reason });
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  const m = kind === 'welcome' ? WELCOME : kind === 'yes-check' ? await getEmailText(env.DB) : kind === 'received' ? orderReceivedEmail(SAMPLE) : kind === 'delivered' ? orderDeliveredEmail(SAMPLE) : null;
  const toList = kind === 'welcome' || kind === 'yes-check';
  if (!m) return new Response('Not found', { status: 404 });
  const html = renderEmail(m.content, {
    siteUrl: url.origin, preheader: m.preheader, name: kind === 'welcome' ? undefined : SAMPLE.customer_name,
    unsubscribeUrl: toList ? `${url.origin}/unsubscribe` : undefined,
    reason: toList ? undefined : 'You’re getting this because you ordered from Juice It Out.',
  });
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
