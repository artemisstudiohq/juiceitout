/**
 * Admin sign-in: PBKDF2-SHA256 password hashes and opaque session tokens.
 * Only a SHA-256 of each session token is stored in D1.
 */
const ITERATIONS = 100_000; // the Workers runtime caps PBKDF2 at 100k iterations
export const SESSION_COOKIE = 'jio_admin';
export const SESSION_DAYS = 14;
export const MIN_PASSWORD = 10;
/** Checked against when the email is unknown, so both failures take the same time. */
export const DUMMY_HASH = 'pbkdf2$100000$' + 'A'.repeat(22) + '==$' + 'A'.repeat(43) + '=';

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'editor';
}

const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(await pbkdf2(password, salt, ITERATIONS))}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [scheme, iter, salt, hash] = (stored ?? '').split('$');
  const n = Number(iter);
  if (scheme !== 'pbkdf2' || !salt || !hash || !Number.isInteger(n) || n < 1 || n > ITERATIONS) return false;
  const got = new Uint8Array(await pbkdf2(password, unb64(salt), n));
  const want = unb64(hash);
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for the password.`;
  if (password.length > 200) return 'That password is too long.';
  return null;
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(bytes = 32): string {
  return b64(crypto.getRandomValues(new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Constant-time string comparison (for the setup key). */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

export async function createSession(db: D1Database, adminId: number): Promise<{ token: string; expires: Date }> {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.batch([
    db.prepare('INSERT INTO admin_sessions (id, admin_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256Hex(token), adminId, expires.toISOString()),
    db.prepare(`UPDATE admin_users SET last_login_at = ${NOW} WHERE id = ?`).bind(adminId),
    db.prepare(`DELETE FROM admin_sessions WHERE expires_at < ${NOW}`),
  ]);
  return { token, expires };
}

export async function getSessionAdmin(db: D1Database, token: string | undefined): Promise<AdminUser | null> {
  if (!token || token.length > 100) return null;
  return db
    .prepare(
      `SELECT a.id, a.email, a.name, a.role FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id
       WHERE s.id = ? AND s.expires_at > ${NOW} AND a.password_hash IS NOT NULL`,
    )
    .bind(await sha256Hex(token))
    .first<AdminUser>();
}

export async function destroySession(db: D1Database, token: string | undefined) {
  if (token) await db.prepare('DELETE FROM admin_sessions WHERE id = ?').bind(await sha256Hex(token)).run();
}

const WINDOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now','-15 minutes')";

/** Too many failed sign-ins for this email or IP in the last 15 minutes? */
export async function isThrottled(db: D1Database, email: string, ip: string): Promise<boolean> {
  const r = await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM login_attempts WHERE email = ?1 AND created_at > ${WINDOW}) AS by_email,
              (SELECT COUNT(*) FROM login_attempts WHERE ip = ?2 AND created_at > ${WINDOW}) AS by_ip`,
    )
    .bind(email, ip)
    .first<{ by_email: number; by_ip: number }>();
  return (r?.by_email ?? 0) >= 8 || (r?.by_ip ?? 0) >= 30;
}

export async function recordFailedLogin(db: D1Database, email: string, ip: string) {
  await db.batch([
    db.prepare('INSERT INTO login_attempts (email, ip) VALUES (?, ?)').bind(email, ip),
    db.prepare(`DELETE FROM login_attempts WHERE created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day')`),
  ]);
}
