import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { inBackground } from '../../lib/email/mailer';
import { requestJoin, sendConfirmation } from '../../lib/signup';
import { isHuman } from '../../lib/turnstile';

export const POST: APIRoute = async ({ request, locals }) => {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim();
  const back = String(form.get('redirect') ?? '/');
  const to = (q: string) => new Response(null, {
    status: 303,
    headers: { Location: `${/^\/(?!\/)/.test(back) ? back : '/'}?${q}#newsletter` },
  });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return to('subscribed=invalid');
  if (!(await isHuman(env.TURNSTILE_SECRET_KEY, form, request.headers.get('cf-connecting-ip')))) return to('subscribed=robot');
  // The welcome email goes out once they confirm (/confirm).
  if (await requestJoin(env.DB, email, String(form.get('name') ?? ''), 'newsletter')) inBackground(locals, sendConfirmation(env.DB, email));
  return to('subscribed=check');
};
