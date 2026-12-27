import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { str } from '../../lib/admin';
import { inBackground } from '../../lib/email/mailer';
import { isHuman } from '../../lib/turnstile';
import { sendWorkbook, signUp } from '../../lib/yes-check';

export const POST: APIRoute = async ({ request, locals }) => {
  const form = await request.formData();
  const to = (q: string) => new Response(null, { status: 303, headers: { Location: `/yes-check?${q}#get` } });
  if (str(form, 'website')) return to('sent=1'); // hidden field: only bots fill it in
  const name = str(form, 'name', 80).replace(/\s+/g, ' ');
  const email = str(form, 'email', 200).toLowerCase();
  if (!name) return to('error=name');
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return to('error=email');
  if (!(await isHuman(env.TURNSTILE_SECRET_KEY, form, request.headers.get('cf-connecting-ip')))) return to('error=robot');
  await signUp(env.DB, email, name);
  inBackground(locals, sendWorkbook(env.DB, email));
  return to('sent=1');
};
