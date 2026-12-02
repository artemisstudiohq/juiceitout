-- Placeholder product so checkout works end to end in test mode.
-- Price confirmed by Prince on 2026-12-02: ₦25,000.
INSERT INTO products (slug, name, description, price_kobo, image_key, stock)
VALUES ('ideas-journal', 'Juice It Out Ideas Journal',
        'A guided journal for capturing, shaping and acting on your ideas.',
        2500000, '/images/journal.png', NULL);
