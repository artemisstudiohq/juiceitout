-- The Yes Check workbook: one row per person who asked for it on /yes-check.
-- They also join `subscribers` (source 'yes-check'), which is where unsubscribing is handled.
CREATE TABLE yes_check_signups (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  email             TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name              TEXT NOT NULL DEFAULT '',
  -- Personal key in the emailed workbook link, so opening it can be counted.
  token             TEXT NOT NULL UNIQUE,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  -- Last time we tried to send the email; the cron retries when email_sent_at is still empty.
  email_tried_at    TEXT,
  email_sent_at     TEXT,
  first_download_at TEXT,
  last_download_at  TEXT,
  download_count    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_yes_check_created ON yes_check_signups(created_at);

-- Text edited in the dashboard, as JSON. Anything missing falls back to the defaults in the code.
CREATE TABLE site_content (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
