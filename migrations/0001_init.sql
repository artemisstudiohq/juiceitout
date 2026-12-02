-- Juice It Out: initial schema.
-- Money is stored in kobo (integer minor units), matching Paystack's API.
-- Timestamps are ISO-8601 UTC strings.

-- Products: the Ideas Journal (and any future editions/bundles).
CREATE TABLE products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  price_kobo    INTEGER NOT NULL CHECK (price_kobo >= 0),
  image_key     TEXT,                       -- R2 key or /public path
  stock         INTEGER,                    -- NULL = unlimited
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Orders. `reference` is the Paystack transaction reference we generate.
-- status: pending -> paid -> fulfilled ; or pending -> failed/abandoned ; paid -> refunded
CREATE TABLE orders (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  reference          TEXT NOT NULL UNIQUE,
  status             TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','paid','failed','abandoned','fulfilled','refunded','cancelled')),
  customer_name      TEXT NOT NULL,
  customer_email     TEXT NOT NULL,
  customer_phone     TEXT NOT NULL DEFAULT '',
  shipping_address   TEXT NOT NULL DEFAULT '',
  shipping_city      TEXT NOT NULL DEFAULT '',
  shipping_state     TEXT NOT NULL DEFAULT '',
  notes              TEXT NOT NULL DEFAULT '',
  subtotal_kobo      INTEGER NOT NULL,
  shipping_kobo      INTEGER NOT NULL DEFAULT 0,
  total_kobo         INTEGER NOT NULL,
  currency           TEXT NOT NULL DEFAULT 'NGN',
  paystack_txn_id    TEXT,
  paid_at            TEXT,
  fulfilled_at       TEXT,
  tracking_info      TEXT NOT NULL DEFAULT '',
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_orders_status ON orders(status, created_at);
CREATE INDEX idx_orders_email ON orders(customer_email);

CREATE TABLE order_items (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INTEGER NOT NULL REFERENCES products(id),
  product_name     TEXT NOT NULL,            -- snapshot at purchase time
  unit_price_kobo  INTEGER NOT NULL,
  quantity         INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- Raw payment events (webhooks), kept for audit and idempotency.
CREATE TABLE payment_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  provider     TEXT NOT NULL DEFAULT 'paystack',
  event        TEXT NOT NULL,
  reference    TEXT,
  payload      TEXT NOT NULL,
  received_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_payment_events_ref ON payment_events(reference);

-- Blog posts (published from the admin dashboard). body is Markdown.
CREATE TABLE posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  excerpt       TEXT NOT NULL DEFAULT '',
  body_md       TEXT NOT NULL DEFAULT '',
  cover_key     TEXT,                      -- R2 key
  author        TEXT NOT NULL DEFAULT 'Juice It Out',
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_at  TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_posts_published ON posts(status, published_at);

-- On-site announcements (banner across the site).
CREATE TABLE announcements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  message     TEXT NOT NULL,
  link_url    TEXT,
  link_label  TEXT,
  active      INTEGER NOT NULL DEFAULT 1,
  starts_at   TEXT,                        -- NULL = immediately
  ends_at     TEXT,                        -- NULL = until turned off
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Email list: newsletter sign-ups and buyers who opted in.
CREATE TABLE subscribers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  email            TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name             TEXT NOT NULL DEFAULT '',
  source           TEXT NOT NULL DEFAULT 'newsletter',  -- newsletter | checkout | import
  status           TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed','unsubscribed','bounced')),
  unsubscribe_token TEXT NOT NULL UNIQUE,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unsubscribed_at  TEXT
);

-- Email campaigns (built and sent from the admin dashboard, later).
CREATE TABLE campaigns (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  subject      TEXT NOT NULL,
  preheader    TEXT NOT NULL DEFAULT '',
  body_html    TEXT NOT NULL DEFAULT '',
  template     TEXT NOT NULL DEFAULT 'default',
  audience     TEXT NOT NULL DEFAULT 'all',   -- all | buyers | newsletter
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','sending','sent','failed')),
  scheduled_at TEXT,
  sent_at      TEXT,
  sent_count   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE campaign_sends (
  campaign_id   INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'queued',  -- queued | sent | failed
  sent_at       TEXT,
  PRIMARY KEY (campaign_id, subscriber_id)
);

-- Admin users for the dashboard (phase 2). Auth will sit behind Cloudflare Access;
-- this table maps Access identities to roles.
CREATE TABLE admin_users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  role       TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('owner','editor')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
