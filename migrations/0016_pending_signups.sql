-- People who used a sign-up form but haven't shown the email address is theirs yet.
-- They move to `subscribers` when they tap the link in the confirmation email, or open
-- the workbook from the Yes Check email. Nobody in here is ever sent a campaign.
CREATE TABLE pending_signups (
  email         TEXT PRIMARY KEY COLLATE NOCASE,
  name          TEXT NOT NULL DEFAULT '',
  source        TEXT NOT NULL CHECK (source IN ('newsletter', 'yes-check')),
  -- Used in the confirm link, and becomes the subscriber's unsubscribe_token.
  token         TEXT NOT NULL UNIQUE,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  -- Confirmation email: last try, last success (the cron retries when it's empty) and how many went out.
  email_tried_at TEXT,
  email_sent_at  TEXT,
  sent_count     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_pending_signups_created ON pending_signups(created_at);
