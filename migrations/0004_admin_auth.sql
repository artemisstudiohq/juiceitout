-- Admin dashboard sign-in: email + password (PBKDF2), server-side sessions.
ALTER TABLE admin_users ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE admin_users ADD COLUMN password_hash TEXT;            -- pbkdf2$<iterations>$<salt b64>$<hash b64>
ALTER TABLE admin_users ADD COLUMN last_login_at TEXT;

-- Only a SHA-256 of the session token is stored, so a leaked database can't be used to sign in.
CREATE TABLE admin_sessions (
  id          TEXT PRIMARY KEY,
  admin_id    INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_admin_sessions_admin ON admin_sessions(admin_id);

-- Failed sign-ins, for simple brute-force throttling.
CREATE TABLE login_attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL COLLATE NOCASE,
  ip          TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_login_attempts_email ON login_attempts(email, created_at);
CREATE INDEX idx_login_attempts_ip ON login_attempts(ip, created_at);

-- Internal notes on an order (not shown to the customer).
ALTER TABLE orders ADD COLUMN admin_notes TEXT NOT NULL DEFAULT '';
