import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { subscribe } from '../../lib/db';
import { inBackground, sendWelcome } from '../../lib/email/mailer';

export const POST: APIRoute = async ({ request, locals }) => {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim();
  const back = String(form.get('redirect') ?? '/');
  const to = (q: string) => new Response(null, {
    status: 303,
    headers: { Location: `${/^\/(?!\/)/.test(back) ? back : '/'}?${q}#newsletter` },
  });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return to('subscribed=invalid');
  const joined = await subscribe(env.DB, email, String(form.get('name') ?? ''), 'newsletter');
  if (joined) inBackground(locals, sendWelcome(env.DB, email.toLowerCase()));
  return to('subscribed=1');
};
