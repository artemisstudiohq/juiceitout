-- Product art from the Figma design, and the Pocket Buddy (₦3,500, from the
-- design's Pocket Buddy page), which has its own "Order Now" button.
UPDATE products SET image_key = '/images/jio-book.webp', name = 'JIO Ideas Journal'
WHERE slug = 'ideas-journal';

INSERT INTO products (slug, name, description, price_kobo, image_key, stock)
VALUES ('pocket-buddy', 'JIO Pocket Buddy',
        'A slim, pocket-sized notepad for capturing ideas on the go.',
        350000, '/images/pocket-buddy.webp', NULL)
ON CONFLICT(slug) DO NOTHING;

-- Messages sent from the Contact page; read from the admin dashboard.
CREATE TABLE contact_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','archived')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_contact_messages_created ON contact_messages(created_at DESC);
