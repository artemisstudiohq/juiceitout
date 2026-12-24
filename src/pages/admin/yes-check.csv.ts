import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { csvRow, fmtDate } from '../../lib/admin';

// Export of Yes Check sign-ups (signed-in admins only, via middleware).
export const GET: APIRoute = async () => {
  const rows = (await env.DB.prepare(
    `SELECT y.*, s.status FROM yes_check_signups y LEFT JOIN subscribers s ON s.email = y.email ORDER BY y.created_at DESC`,
  ).all<Record<string, string | number | null>>()).results;
  const date = (v: string | number | null) => (v ? fmtDate(String(v)) : '');
  let out = '\ufeff' + csvRow(['Name', 'Email', 'Signed up', 'Workbook email sent', 'First download', 'Downloads', 'Newsletter']);
  for (const r of rows) out += csvRow([r.name, r.email, date(r.created_at), date(r.email_sent_at), date(r.first_download_at), r.download_count, r.status ?? 'unsubscribed']);
  return new Response(out, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="yes-check-signups-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
};
