import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { csvRow, fmtDate } from '../../lib/admin';

// Export of the email list (signed-in admins only, via middleware).
export const GET: APIRoute = async () => {
  const rows = (await env.DB.prepare('SELECT email, name, source, status, created_at, unsubscribed_at, left_out_at FROM subscribers ORDER BY created_at DESC')
    .all<Record<string, string | null>>()).results;
  let out = '﻿' + csvRow(['Email', 'Name', 'Source', 'Status', 'Joined', 'Unsubscribed', 'Left out of emails since']);
  for (const r of rows) out += csvRow([r.email, r.name, r.source, r.status, fmtDate(r.created_at), r.unsubscribed_at ? fmtDate(r.unsubscribed_at) : '', r.left_out_at ? fmtDate(r.left_out_at) : '']);
  return new Response(out, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="juiceitout-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
};
