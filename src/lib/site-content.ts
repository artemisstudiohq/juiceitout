/** Text that can be edited in the dashboard (table site_content), with defaults from the code. */
export async function getContent<T extends object>(db: D1Database, key: string, defaults: T): Promise<T> {
  const row = await db.prepare('SELECT value_json FROM site_content WHERE key = ?').bind(key).first<{ value_json: string }>();
  if (!row) return defaults;
  try {
    return { ...defaults, ...(JSON.parse(row.value_json) as Partial<T>) };
  } catch {
    return defaults;
  }
}

export const saveContent = (db: D1Database, key: string, value: object) =>
  db.prepare(
    `INSERT INTO site_content (key, value_json) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).bind(key, JSON.stringify(value)).run();

export const resetContent = (db: D1Database, key: string) => db.prepare('DELETE FROM site_content WHERE key = ?').bind(key).run();
