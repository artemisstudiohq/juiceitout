import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { SESSION_COOKIE, destroySession } from '../../lib/auth';

export const POST: APIRoute = async ({ cookies, redirect }) => {
  await destroySession(env.DB, cookies.get(SESSION_COOKIE)?.value);
  cookies.delete(SESSION_COOKIE, { path: '/' });
  return redirect('/admin/login', 303);
};
