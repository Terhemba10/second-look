import { PGlite } from '@electric-sql/pglite';
import { createApp, type Deps } from '../server/app';
import { migrate, type Db } from '../server/db';
import type { Mail } from '../server/mail';

/** Postgres in memory, for tests only. */
export async function memoryDb(): Promise<Db> {
  const lite = new PGlite();
  const db: Db = {
    query: async <T>(sql: string, params: unknown[] = []) => (await lite.query<T>(sql, params)).rows,
    close: () => lite.close(),
  };
  await migrate(db);
  return db;
}

export function testApp(db: Db, extra: Partial<Deps> = {}) {
  const sent: Mail[] = [];
  const logs: string[] = [];
  const app = createApp({ db, analyzer: null, mailer: { send: async (m) => void sent.push(m) }, secret: 'test-secret', log: (m) => logs.push(m), ...extra });
  const call = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) =>
    app.request(`/api${path}`, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return { app, call, sent, logs };
}
