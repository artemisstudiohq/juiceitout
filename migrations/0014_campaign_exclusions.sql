-- People left out of one campaign. They stay on the list and get every other email.
CREATE TABLE campaign_exclusions (
  campaign_id   INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  PRIMARY KEY (campaign_id, subscriber_id)
);

-- Left out of every campaign and blog email until put back. They stay on the list.
-- Emails they ask for (orders, the Yes Check workbook) still go out.
ALTER TABLE subscribers ADD COLUMN left_out_at TEXT;
