import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { subscribe } from '../../lib/db';

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim();
  const back = String(form.get('redirect') ?? '/');
  const to = (q: string) => new Response(null, {
    status: 303,
    headers: { Location: `${/^\/(?!\/)/.test(back) ? back : '/'}?${q}#newsletter` },
  });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return to('subscribed=invalid');
  await subscribe(env.DB, email, String(form.get('name') ?? ''), 'newsletter');
  return to('subscribed=1');
};
