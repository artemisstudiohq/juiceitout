import type { APIRoute } from 'astro';
import { parseCampaignForm } from '../../../lib/email/form';
import { renderEmail } from '../../../lib/email/template';

// Live preview for the campaign editor: renders the email from the form as it is now.
export const POST: APIRoute = async ({ request, url, locals }) => {
  const f = parseCampaignForm(await request.formData());
  const html = renderEmail(f.content, {
    siteUrl: url.origin,
    preheader: f.preheader,
    name: locals.admin?.name || 'Juicer',
    unsubscribeUrl: `${url.origin}/unsubscribe`,
  });
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
