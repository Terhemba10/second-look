// Postgres only (Neon in production). Nothing is ever kept in local files.
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
}

/** Thrown when there is no database or it cannot be reached. The checker keeps working without one. */
export class DbUnavailable extends Error {}

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, email text UNIQUE, created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash text PRIMARY KEY, user_id text NOT NULL, expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_codes (email text PRIMARY KEY, code_hash text NOT NULL, expires_at timestamptz NOT NULL, attempts int NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS cases (id text PRIMARY KEY, user_id text NOT NULL, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS trusted (id text PRIMARY KEY, user_id text NOT NULL, name text NOT NULL, email text)`,
  `CREATE TABLE IF NOT EXISTS shares (token_hash text PRIMARY KEY, id text NOT NULL, user_id text NOT NULL, data jsonb NOT NULL, expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reminders (id text PRIMARY KEY, user_id text NOT NULL, due_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rate (key text PRIMARY KEY, count int NOT NULL, resets_at bigint NOT NULL)`,
];

export async function migrate(db: Pick<Db, 'query'>) {
  for (const statement of SCHEMA) await db.query(statement);
}

/** Connects on first use, so a missing or sleeping database never stops the app from starting. */
export function createDb(url: string | undefined, log: (msg: string) => void = console.log): Db {
  let ready: Promise<{ query: Db['query']; close: Db['close'] }> | null = null;
  const connect = async () => {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 8000, idleTimeoutMillis: 10_000 });
    pool.on('error', () => {}); // an idle connection dropping must not end the process
    const query = async <T>(sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows as T[];
    try {
      await migrate({ query });
    } catch (err) {
      await pool.end().catch(() => {});
      throw err;
    }
    return { query, close: () => pool.end() };
  };
  const get = () => {
    if (!url) return Promise.reject(new DbUnavailable('DATABASE_URL is not set'));
    ready ??= connect().catch((err: { code?: string }) => {
      ready = null; // try again next time
      log(`Database unavailable${err?.code ? ` (${err.code})` : ''}. Check DATABASE_URL.`); // never print the URL
      throw new DbUnavailable('The database could not be reached');
    });
    return ready;
  };
  return {
    query: async <T>(sql: string, params?: unknown[]) => (await get()).query<T>(sql, params),
    close: async () => { if (ready) await (await ready).close(); },
  };
}
