-- Blog posts can email everyone on the list when they go live.
ALTER TABLE posts ADD COLUMN email_subscribers INTEGER NOT NULL DEFAULT 1;
ALTER TABLE posts ADD COLUMN emailed_at TEXT;
-- Posts already live before this feature are treated as announced, so nothing old gets emailed.
UPDATE posts SET emailed_at = COALESCE(published_at, strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE status = 'published';

-- Buyers join the list (source 'selar'), so campaigns can reach them. Every email has an unsubscribe link.
INSERT OR IGNORE INTO subscribers (email, name, source, unsubscribe_token)
SELECT lower(customer_email), MAX(customer_name), 'selar', lower(hex(randomblob(16)))
FROM orders WHERE status IN ('paid', 'fulfilled') AND customer_email LIKE '%@%'
GROUP BY lower(customer_email);
