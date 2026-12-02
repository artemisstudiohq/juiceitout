-- Optional wide header banner shown at the top of a blog post. When empty, the
-- post's thumbnail (cover_key) is used as the banner.
ALTER TABLE posts ADD COLUMN banner_key TEXT;
