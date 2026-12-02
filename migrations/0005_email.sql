-- Email campaigns built in the dashboard, plus the automatic emails
-- (welcome, order received, order delivered).

-- The editor's fields (headline, body, band points, button…) as JSON; HTML is rendered per person at send time.
ALTER TABLE campaigns ADD COLUMN content_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE campaigns ADD COLUMN failed_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN error TEXT;
ALTER TABLE campaigns ADD COLUMN updated_at TEXT;

-- 'sending' = claimed by a worker; claimed_at lets a crashed batch be retried.
ALTER TABLE campaign_sends ADD COLUMN claimed_at TEXT;
ALTER TABLE campaign_sends ADD COLUMN error TEXT;
CREATE INDEX idx_campaign_sends_status ON campaign_sends(campaign_id, status);

ALTER TABLE subscribers ADD COLUMN welcomed_at TEXT;
ALTER TABLE orders ADD COLUMN received_email_at TEXT;
ALTER TABLE orders ADD COLUMN delivered_email_at TEXT;
