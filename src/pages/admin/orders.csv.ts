import type { APIRoute } from 'astro';
import { env } from '../../lib/env';
import { ORDER_STATUS, csvRow, fmtDate } from '../../lib/admin';

// Spreadsheet export of orders (signed-in admins only, via middleware).
export const GET: APIRoute = async ({ url }) => {
  const status = url.searchParams.get('status') ?? '';
  const filter = ORDER_STATUS[status] ? 'WHERE o.status = ?' : "WHERE o.status <> 'pending'";
  const stmt = env.DB.prepare(
    `SELECT o.*, (SELECT GROUP_CONCAT(i.quantity || ' x ' || i.product_name, '; ') FROM order_items i WHERE i.order_id = o.id) AS items
     FROM orders o ${filter} ORDER BY o.created_at DESC`,
  );
  const rows = (await (ORDER_STATUS[status] ? stmt.bind(status) : stmt).all<Record<string, string | number | null>>()).results;
  let out = '﻿' + csvRow(['Order', 'Date', 'Status', 'Name', 'Email', 'Phone', 'Address', 'City', 'State', 'Items', 'Total (NGN)', 'Paid at', 'Shipped at', 'Tracking', 'Customer note']);
  for (const o of rows) {
    out += csvRow([
      o.reference, fmtDate(o.created_at as string), ORDER_STATUS[o.status as string]?.label ?? o.status,
      o.customer_name, o.customer_email, o.customer_phone, o.shipping_address, o.shipping_city, o.shipping_state,
      o.items, (Number(o.total_kobo) / 100).toFixed(2), fmtDate(o.paid_at as string | null), fmtDate(o.fulfilled_at as string | null),
      o.tracking_info, o.notes,
    ]);
  }
  const day = new Date().toISOString().slice(0, 10);
  return new Response(out, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="juiceitout-orders-${day}.csv"`,
    },
  });
};
