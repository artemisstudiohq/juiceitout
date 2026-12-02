import type { APIRoute } from 'astro';
import { env } from '../../../../lib/env';
import { renderEmail, type EmailContent } from '../../../../lib/email/template';

// The saved campaign as it will look in an inbox (admins only).
export const GET: APIRoute = async ({ params, url, locals }) => {
  const c = await env.DB.prepare('SELECT preheader, content_json FROM campaigns WHERE id = ?').bind(Number(params.id))
    .first<{ preheader: string; content_json: string }>();
  if (!c) return new Response('Not found', { status: 404 });
  const html = renderEmail(JSON.parse(c.content_json) as EmailContent, {
    siteUrl: url.origin, preheader: c.preheader, name: locals.admin?.name || 'Juicer', unsubscribeUrl: `${url.origin}/unsubscribe`,
  });
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
