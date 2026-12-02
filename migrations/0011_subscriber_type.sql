-- Lets the dashboard mark someone as a buyer by hand (e.g. bought in person or on another channel).
-- Anyone with a paid order counts as a buyer anyway; this flag covers everyone else.
ALTER TABLE subscribers ADD COLUMN is_buyer INTEGER NOT NULL DEFAULT 0;
UPDATE subscribers SET is_buyer = 1
WHERE lower(email) IN (SELECT lower(customer_email) FROM orders WHERE status IN ('paid', 'fulfilled'));
