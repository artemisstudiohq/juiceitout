import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { WORKBOOK_ASSET, WORKBOOK_FILENAME, looksLikeBot, openWorkbook } from '../../lib/yes-check';

// The personal link in the workbook email: counts the download, then sends the PDF.
const serve = (count: boolean): APIRoute => async ({ request, url, redirect }) => {
  const token = url.searchParams.get('t') ?? '';
  const known = token && (await openWorkbook(env.DB, token, count && !looksLikeBot(request.headers.get('user-agent'))));
  if (!known) return redirect('/yes-check', 302);
  const file = await env.ASSETS.fetch(new URL(WORKBOOK_ASSET, url));
  if (!file.ok) return new Response('The workbook is not available right now. Please try again in a few minutes.', { status: 503 });
  return new Response(file.body, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `inline; filename="${WORKBOOK_FILENAME}"`,
      'cache-control': 'private, no-cache',
      'accept-ranges': 'none',
      'x-robots-tag': 'noindex',
    },
  });
};

export const GET = serve(true);
export const HEAD = serve(false);
