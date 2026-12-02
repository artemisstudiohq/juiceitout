-- Placeholder product so checkout works end to end in test mode.
-- Price and copy to be confirmed by the Juice It Out team.
INSERT INTO products (slug, name, description, price_kobo, image_key, stock)
VALUES ('ideas-journal', 'Juice It Out Ideas Journal',
        'A guided journal for capturing, shaping and acting on your ideas.',
        1500000, '/images/journal.png', NULL);
