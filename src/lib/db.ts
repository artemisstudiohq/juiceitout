export interface Product {
  id: number;
  slug: string;
  name: string;
  description: string;
  price_kobo: number;
  image_key: string | null;
  stock: number | null;
  active: number;
  /** Selar checkout page; when set, the buy buttons send people there. */
  selar_url?: string | null;
}

export interface Order {
  id: number;
  reference: string;
  status: string;
  customer_name: string;
  customer_email: string;
  total_kobo: number;
  currency: string;
}

export interface Post {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  body_md: string;
  cover_key: string | null;
  banner_key?: string | null;
  author: string;
  published_at: string | null;
}

export interface Announcement {
  id: number;
  message: string;
  link_url: string | null;
  link_label: string | null;
}

export const getProduct = (db: D1Database, slug: string) =>
  db.prepare('SELECT * FROM products WHERE slug = ? AND active = 1').bind(slug).first<Product>();

export const listPublishedPosts = async (db: D1Database, limit = 20) =>
  (
    await db
      .prepare(
        `SELECT id, slug, title, excerpt, cover_key, banner_key, author, published_at, '' AS body_md
         FROM posts WHERE status = 'published' AND published_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')
         ORDER BY published_at DESC LIMIT ?`,
      )
      .bind(limit)
      .all<Post>()
  ).results;

export const getPublishedPost = (db: D1Database, slug: string) =>
  db
    .prepare(
      `SELECT * FROM posts WHERE slug = ? AND status = 'published'
       AND published_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
    )
    .bind(slug)
    .first<Post>();

export const getActiveAnnouncement = (db: D1Database) =>
  db
    .prepare(
      `SELECT id, message, link_url, link_label FROM announcements
       WHERE active = 1
         AND (starts_at IS NULL OR starts_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         AND (ends_at IS NULL OR ends_at > strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ORDER BY created_at DESC LIMIT 1`,
    )
    .first<Announcement>();

export function newToken() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Adds or re-subscribes an email. Returns true when the person is new (or came back) to the list. */
export async function subscribe(db: D1Database, email: string, name: string, source: string, token = newToken()): Promise<boolean> {
  const row = await db
    .prepare(
      `INSERT INTO subscribers (email, name, source, unsubscribe_token) VALUES (?, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET status = 'subscribed', unsubscribed_at = NULL,
         name = CASE WHEN subscribers.name = '' THEN excluded.name ELSE subscribers.name END
       WHERE subscribers.status = 'unsubscribed' AND excluded.source IN ('newsletter', 'yes-check')
       RETURNING id`,
    )
    .bind(email.trim().toLowerCase(), name.trim(), source, token)
    .first<{ id: number }>();
  return row != null;
}

export interface Testimonial {
  id: number; name: string; role: string; quote: string; photo_url: string | null; sort_order: number; visible: number; created_at: string;
}

/** Testimonials for the home page, in the order set in the dashboard. */
export const listVisibleTestimonials = async (db: D1Database) =>
  (await db.prepare('SELECT * FROM testimonials WHERE visible = 1 ORDER BY sort_order, id').all<Testimonial>()).results;
