-- Selar takes payments: each product can link to its Selar page, and sales
-- arrive through a Zapier webhook (see src/pages/api/selar/webhook.ts).
ALTER TABLE products ADD COLUMN selar_url TEXT;
