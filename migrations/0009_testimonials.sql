-- Testimonials shown on the home page, managed from the admin dashboard.
-- photo_url is a site path: /media/<key> for uploads, or /images/... for built-in pictures.
CREATE TABLE testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  photo_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- The placeholder from the design, so the home page looks the same until real ones are added.
INSERT INTO testimonials (name, role, quote, photo_url, sort_order) VALUES
('PrinceDynamic', 'Brand Designer & Art Director',
 'The Juice It Out Journal has completely transformed the way I brainstorm and organize my ideas. Its unique structure helps me turn abstract thoughts into clear, actionable designs. I’ve never been this confident, and people around me have noticed the difference too. It’s like having a personal coach on every project!',
 '/images/testimonial.webp', 1);
