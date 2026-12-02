import type { APIRoute } from 'astro';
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

export const GET: APIRoute = ({ params, url }) => {
  const kind = params.kind;
  const m = kind === 'welcome' ? WELCOME : kind === 'received' ? orderReceivedEmail(SAMPLE) : kind === 'delivered' ? orderDeliveredEmail(SAMPLE) : null;
  if (!m) return new Response('Not found', { status: 404 });
  const html = renderEmail(m.content, {
    siteUrl: url.origin, preheader: m.preheader, name: kind === 'welcome' ? 'Juicer' : SAMPLE.customer_name,
    unsubscribeUrl: kind === 'welcome' ? `${url.origin}/unsubscribe` : undefined,
    reason: kind === 'welcome' ? undefined : 'You’re getting this because you ordered from Juice It Out.',
  });
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
