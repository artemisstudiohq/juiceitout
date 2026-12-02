import { defineMiddleware } from 'astro:middleware';
import { env } from './lib/env';
import { SESSION_COOKIE, getSessionAdmin } from './lib/auth';

// Pages under /admin that work without a session.
const PUBLIC_ADMIN = new Set(['/admin/login', '/admin/setup']);

/**
 * Guards the admin dashboard: every /admin page needs a valid session, and
 * nothing there is cached or indexed. (Astro's built-in origin check already
 * rejects cross-site form posts.)
 */
export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/admin' && !path.startsWith('/admin/')) return next();

  if (!PUBLIC_ADMIN.has(path)) {
    const admin = await getSessionAdmin(env.DB, ctx.cookies.get(SESSION_COOKIE)?.value);
    if (!admin) {
      const back = ctx.url.pathname + ctx.url.search;
      return ctx.redirect(`/admin/login?next=${encodeURIComponent(back)}`, 303);
    }
    ctx.locals.admin = admin;
  }

  const res = await next();
  res.headers.set('cache-control', 'no-store');
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  res.headers.set('x-frame-options', 'SAMEORIGIN'); // the email preview is framed by the campaign editor
  res.headers.set('referrer-policy', 'same-origin');
  return res;
});
