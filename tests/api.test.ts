import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../server/db';
import { research } from '../server/research';
import { SAMPLES } from '../shared/samples';
import { memoryDb, testApp } from './helpers';

let db: Db;
let sent: ReturnType<typeof testApp>['sent'];
let logs: string[];
let app: ReturnType<typeof testApp>['app'];
let request: ReturnType<typeof testApp>['call'];
let clock = new Date();

beforeAll(async () => {
  db = await memoryDb();
  ({ app, sent, logs, call: request } = testApp(db, { now: () => clock }));
}, 60_000);
afterAll(() => db.close());

const call = (path: string, method = 'GET', body?: unknown, cookie?: string) => request(path, method, body, cookie ? { Cookie: cookie } : {});

const everything = async () => {
  const tables = ['users', 'sessions', 'login_codes', 'cases', 'trusted', 'shares', 'reminders', 'rate'];
  const rows = await Promise.all(tables.map((t) => db.query(`SELECT * FROM ${t}`)));
  return Object.fromEntries(tables.map((t, i) => [t, rows[i]]));
};

describe('privacy', () => {
  it('keeps no personal data after a check that is not saved', async () => {
    const res = await call('/check', 'POST', SAMPLES[0].input);
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toBeNull();
    const data = await everything();
    for (const [table, rows] of Object.entries(data)) if (table !== 'rate') expect(rows, table).toEqual([]);
    expect(JSON.stringify(data) + logs.join()).not.toMatch(/Margaret|Daniel|soulmate|gmail/i);
  });

  it('masks secrets, saves only when asked, and deletes everything', async () => {
    const res = await call('/cases', 'POST', { name: 'Test', level: 'stop', flags: [], chatText: 'my card 4111 1111 1111 1111' });
    const cookie = res.headers.get('set-cookie')!.split(';')[0];
    await call('/trusted', 'POST', { name: 'Sam', email: 'sam@example.com' }, cookie);
    expect(JSON.stringify(await db.query('SELECT data FROM cases'))).not.toContain('4111');
    expect((await (await call('/cases', 'GET', undefined, cookie)).json()).cases).toHaveLength(1);
    expect((await (await call('/cases')).json()).cases).toHaveLength(0); // another visitor sees nothing
    await call('/me', 'DELETE', undefined, cookie);
    const data = await everything();
    for (const [table, rows] of Object.entries(data)) if (table !== 'rate') expect(rows, table).toEqual([]);
  });
});

describe('sign-in, sharing and email', () => {
  it('signs in with a one-time code, shares a summary and schedules a reminder', async () => {
    expect((await call('/reminder', 'POST', {})).status).toBe(401);
    await call('/auth/request', 'POST', { email: 'Pat@Example.com' });
    const code = /\d{6}/.exec(sent.at(-1)!.text)![0];
    expect((await call('/auth/verify', 'POST', { email: 'pat@example.com', code: code === '000000' ? '000001' : '000000' })).status).toBe(401);
    const ok = await call('/auth/verify', 'POST', { email: 'pat@example.com', code });
    const cookie = ok.headers.get('set-cookie')!.split(';')[0];

    const share = await (await call('/shares', 'POST', { level: 'stop', personName: 'Daniel', flags: [{ id: 'travel', quotes: ['pay the travel fee'] }, { id: 'made-up', quotes: ['visit evil.example'] }] }, cookie)).json();
    const view = await (await call(`/shares/${share.token}`)).json();
    expect(view.flags.map((f: { id: string }) => f.id)).toEqual(['travel']);
    await call(`/shares/${share.id}`, 'DELETE', undefined, cookie);
    expect((await call(`/shares/${share.token}`)).status).toBe(404);

    expect((await call('/reminder', 'POST', {}, cookie)).status).toBe(200);
    const emails = sent.length;
    await call('/cron');
    expect(sent.length).toBe(emails); // not due yet
    clock = new Date(Date.now() + 25 * 3_600_000);
    expect((await (await call('/cron')).json()).sent).toBe(1);
    expect(sent.at(-1)!.to).toBe('pat@example.com');
    expect(await db.query('SELECT * FROM reminders')).toEqual([]);
    clock = new Date();
  });
});

describe('limits', () => {
  it('rejects form posts, oversized text and fake images', async () => {
    expect((await app.request('/api/check', { method: 'POST', body: 'a=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status).toBe(415);
    expect((await call('/check', 'POST', { chatText: 'x'.repeat(40_001) })).status).toBe(400);
    expect((await call('/check', 'POST', { images: [{ mediaType: 'image/png', data: 'aGVsbG8gd29ybGQ=' }] })).status).toBe(400);
  });
  it('rate limits repeated checks', async () => {
    let last = 200;
    for (let i = 0; i < 40 && last === 200; i++) last = (await call('/check', 'POST', { chatText: 'hi' })).status;
    expect(last).toBe(429);
  });
});

describe('research labels', () => {
  const rdap = (date: string) => (async () => Response.json({ events: [{ eventAction: 'registration', eventDate: date }] })) as unknown as typeof fetch;
  it('labels a new website, a free official-looking email and unchecked details', async () => {
    const items = await research({ website: 'new-trade.example.com', email: 'hart.army@gmail.com', phone: '+1 555 0100', hasPhoto: true }, rdap(new Date().toISOString()));
    expect(items.map((i) => i.label).sort()).toEqual(['unchecked', 'unchecked', 'warning', 'warning']);
  });
  it('says "could not check" when the lookup fails', async () => {
    const items = await research({ website: 'example.com' }, (async () => { throw new Error('offline'); }) as unknown as typeof fetch);
    expect(items[0].label).toBe('unchecked');
  });
});
