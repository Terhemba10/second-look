import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Analyzer } from '../server/ai';
import { createDb, type Db } from '../server/db';
import { createMailer } from '../server/mail';
import { SAMPLES } from '../shared/samples';
import { memoryDb, testApp } from './helpers';

let db: Db;
beforeAll(async () => { db = await memoryDb(); }, 60_000);
afterAll(() => db.close());
beforeEach(async () => { await db.query('DELETE FROM rate'); });

const quiet: Analyzer = async () => ({ transcript: [], red_flags: [] });
// The rules are unsure about this one, so it is what reaches the AI.
const unsure = { chatText: 'Sam: I have been thinking about you all day, my darling.\nMe: That is sweet.\nSam: I am a bit short this month. Could you help me out a little?', facts: { metInPerson: 'no' } };
const consented = { ...unsure, aiConsent: true };
const aiApp = (extra: Parameters<typeof testApp>[1] = {}) => {
  const analyzer = vi.fn(quiet);
  return { analyzer, ...testApp(db, { analyzer, aiDailyLimit: 3, aiGlobalCap: 100, trustProxy: true, ...extra }) };
};
const check = async (call: ReturnType<typeof testApp>['call'], ip = '10.0.0.1', body: object = consented, country = 'NG') =>
  (await call('/check', 'POST', body, { 'x-real-ip': ip, 'x-vercel-ip-country': country })).json();

describe('the five sample cases', () => {
  it.each([['without AI', false, 'partial'], ['with the AI step', true, 'low']] as const)('%s', async (_label, aiConsent, ordinary) => {
    const { call } = aiApp({ aiDailyLimit: 10 });
    const results = [];
    for (const s of SAMPLES) results.push(await check(call, '10.1.0.1', { ...s.input, aiConsent }));
    // The two ordinary samples mention money, so only the AI step may call them low concern.
    expect(results.map((r) => r.level)).toEqual(['stop', 'stop', 'stop', ordinary, ordinary]);
    expect(results.map((r) => r.usedAI)).toEqual([false, false, false, aiConsent, aiConsent]);
  });
});

describe('the AI layer', () => {
  it('is skipped, with the rules still working, when there is no Gemini key', async () => {
    const { call } = testApp(db);
    const r = await check(call);
    expect(r).toMatchObject({ level: 'partial', usedAI: false, ai: { state: 'off' } });
    expect(r.fallbackReason).toMatch(/not available/);
  });

  it('is never called without consent', async () => {
    const { call, analyzer } = aiApp();
    const r = await check(call, '10.0.0.1', unsure);
    expect(analyzer).not.toHaveBeenCalled();
    expect(r).toMatchObject({ usedAI: false, level: 'partial', ai: { state: 'ready', left: 3 } });
  });

  it('counts down and stops at the daily allowance', async () => {
    const { call, analyzer } = aiApp();
    for (const left of [2, 1, 0]) expect((await check(call)).ai.left).toBe(left);
    const r = await check(call);
    expect(r).toMatchObject({ usedAI: false, level: 'partial', ai: { state: 'used_up', left: 0 } });
    expect(r.fallbackReason).toMatch(/midnight UTC/);
    expect(analyzer).toHaveBeenCalledTimes(3);
    expect((await check(call, '10.0.0.2')).usedAI).toBe(true); // someone else is not affected
  });

  it('stops everyone at the global cap', async () => {
    const { call, analyzer } = aiApp({ aiGlobalCap: 2 });
    await check(call, '10.0.0.1');
    await check(call, '10.0.0.2');
    const r = await check(call, '10.0.0.3');
    expect(r).toMatchObject({ usedAI: false, ai: { state: 'busy_today' } });
    expect(analyzer).toHaveBeenCalledTimes(2);
  });

  it('holds the allowance when requests arrive together', async () => {
    const { call, analyzer } = aiApp();
    await Promise.all(Array.from({ length: 8 }, () => check(call)));
    expect(analyzer).toHaveBeenCalledTimes(3);
  });

  it('resets at midnight UTC', async () => {
    let now = new Date('2026-12-19T23:59:00Z');
    const { call } = aiApp({ aiDailyLimit: 1, now: () => now });
    expect((await check(call)).usedAI).toBe(true);
    expect((await check(call)).usedAI).toBe(false);
    now = new Date('2026-12-20T00:01:00Z');
    expect((await check(call)).usedAI).toBe(true);
  });

  it('does not count a failed AI call', async () => {
    const { call } = testApp(db, { analyzer: async () => { throw new Error('The AI service is busy'); }, trustProxy: true });
    expect(await check(call)).toMatchObject({ usedAI: false, level: 'partial', ai: { left: 3 } });
  });

  it('is off where Google allows only its paid service', async () => {
    const { call, analyzer } = aiApp();
    const r = await check(call, '10.0.0.1', consented, 'GB');
    expect(r).toMatchObject({ level: 'partial', usedAI: false, ai: { state: 'region' } });
    expect(analyzer).not.toHaveBeenCalled();
  });
});

describe('email limits', () => {
  it('will not send one address a stream of codes, even from different places', async () => {
    let now = new Date('2026-12-19T10:00:00Z');
    const { call, sent } = testApp(db, { trustProxy: true, now: () => now });
    const ask = (ip: string) => call('/auth/request', 'POST', { email: 'target@example.com' }, { 'x-real-ip': ip });
    expect((await ask('1.1.1.1')).status).toBe(200);
    expect((await ask('2.2.2.2')).status).toBe(429); // within a minute
    for (let i = 0; i < 6; i++) {
      now = new Date(now.getTime() + 61_000);
      await ask(`3.3.3.${i}`);
    }
    expect(sent).toHaveLength(4); // four an hour at most
  });

  it('names the missing email variables', () => {
    const logs: string[] = [];
    expect(createMailer({ GMAIL_USER: 'a@example.com' }, 'http://x', (m) => logs.push(m))).toBeNull();
    expect(logs[0]).toContain('GMAIL_APP_PASSWORD');
  });
});

describe('without a database or secret', () => {
  const broken = createDb(undefined, () => {});
  it('still checks a chat, and says saving is unavailable', async () => {
    const { call } = testApp(broken, { analyzer: quiet });
    expect(await check(call)).toMatchObject({ level: 'partial', usedAI: false, ai: { state: 'off' } });
    expect((await (await call('/status')).json()).saving).toBe(false);
    for (const res of [await call('/auth/request', 'POST', { email: 'a@example.com' }), await call('/cases', 'POST', { name: 'x', level: 'low', flags: [] })]) {
      expect(res.status).toBe(503);
      expect((await res.json()).error).toMatch(/not available/);
    }
  });
  it('turns sign-in off in production when SESSION_SECRET is missing', async () => {
    const { call, sent } = testApp(db, { secret: undefined, production: true });
    expect((await call('/auth/request', 'POST', { email: 'a@example.com' })).status).toBe(503);
    expect(sent).toHaveLength(0);
  });
});
