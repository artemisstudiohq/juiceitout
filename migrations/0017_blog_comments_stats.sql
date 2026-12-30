-- Comments on blog posts. Replies are one level deep: parent_id is always a top-level comment.
CREATE TABLE post_comments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id       INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_id     INTEGER REFERENCES post_comments(id) ON DELETE CASCADE,
  reply_to_name TEXT NOT NULL DEFAULT '',   -- who a reply answers, when that was itself a reply
  name          TEXT NOT NULL,
  body          TEXT NOT NULL,
  visitor       TEXT NOT NULL DEFAULT '',   -- random id kept in the visitor's browser
  is_team       INTEGER NOT NULL DEFAULT 0, -- written from the dashboard
  -- held: waits for approval in the dashboard. hidden: taken off the site by an admin.
  status        TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible','held','hidden')),
  seen_at       TEXT,                       -- when it was first shown in the dashboard
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_post_comments_post ON post_comments(post_id, created_at);
CREATE INDEX idx_post_comments_parent ON post_comments(parent_id);
CREATE INDEX idx_post_comments_created ON post_comments(created_at);

CREATE TABLE comment_likes (
  comment_id INTEGER NOT NULL REFERENCES post_comments(id) ON DELETE CASCADE,
  visitor    TEXT NOT NULL,
  PRIMARY KEY (comment_id, visitor)
) WITHOUT ROWID;
CREATE TABLE post_likes (
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  visitor    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (post_id, visitor)
) WITHOUT ROWID;

-- One row each time a post is opened. No names, emails or IP addresses.
CREATE TABLE post_views (
  id         TEXT PRIMARY KEY,              -- made by the browser, so "read to the end" can find its view
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  visitor    TEXT NOT NULL,
  source     TEXT NOT NULL,
  read_end   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) WITHOUT ROWID;
CREATE INDEX idx_post_views_post ON post_views(post_id, created_at);

-- Links tapped inside a post, and its share buttons.
CREATE TABLE post_clicks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  visitor    TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('link','share')),
  target     TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_post_clicks_post ON post_clicks(post_id, created_at);
