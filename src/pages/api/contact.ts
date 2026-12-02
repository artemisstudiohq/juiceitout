import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { parseContact } from '../../lib/contact';

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const to = (q: string) => new Response(null, { status: 303, headers: { Location: `/contact?${q}#message` } });
  // Honeypot: real people never fill the hidden "website" field.
  if (String(form.get('website') ?? '')) return to('sent=1');
  const parsed = parseContact(form);
  if (!parsed.ok) return to(new URLSearchParams({ error: parsed.errors.join(' ') }).toString());
  const { name, email, phone, message } = parsed.value;
  await env.DB.prepare('INSERT INTO contact_messages (name, email, phone, message) VALUES (?, ?, ?, ?)')
    .bind(name, email, phone, message)
    .run();
  return to('sent=1');
};
