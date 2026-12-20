import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import { DEMO_CORRECTION, DEMO_DRAFT } from '../shared/demo.js';
import { FLAG_BY_ID } from '../shared/flags.js';
import { DEMO } from '../shared/samples.js';
import { maskSecrets } from '../shared/mask.js';
import type { Analyzer } from './ai.js';
import { assess, runCheck } from './check.js';
import { DbUnavailable, type Db } from './db.js';
import { reminderText, type Mailer } from './mail.js';
import type { Blocked, AiStatus, How } from '../shared/types.js';

export interface Deps {
  db: Db;
  analyzer: Analyzer | null;
  mailer: Mailer | null;
  secret?: string;
  cronSecret?: string;
  aiDailyLimit?: number;
  aiGlobalCap?: number;
  now?: () => Date;
  production?: boolean;
  trustProxy?: boolean;
  appUrl?: string;
  log?: (msg: string) => void;
}

const COOKIE = 'sl_session';
const SESSION_DAYS = 90;
const SHARE_DAYS = 14;
// Used only when Vercel's country header is missing: signs that the visitor is in the EEA, UK or Switzerland.
const EUROPE_ZONES = new Set([
  ...'London Belfast Jersey Guernsey Isle_of_Man Dublin Paris Berlin Busingen Madrid Rome Amsterdam Brussels Vienna Vaduz Stockholm Mariehamn Copenhagen Oslo Helsinki Warsaw Prague Budapest Bucharest Sofia Athens Lisbon Luxembourg Zurich Tallinn Riga Vilnius Ljubljana Bratislava Zagreb Malta'.split(' ').map((c) => `Europe/${c}`),
  'Atlantic/Reykjavik', 'Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Asia/Nicosia', 'Asia/Famagusta', 'Africa/Ceuta', 'Arctic/Longyearbyen',
  'America/Guadeloupe', 'America/Martinique', 'America/Cayenne', 'America/Marigot', 'Indian/Reunion', 'Indian/Mayotte',
]);
const EUROPE_LANGS = new Set('bg hr cs da nl et fi el hu ga is it lv lt mt nb no pl ro sk sl sv de'.split(' '));
const looksEuropean = (zone: string, language: string) => {
  const [lang, region] = language.split(',')[0].split(';')[0].trim().split('-');
  return EUROPE_ZONES.has(zone) || (region ? PAID_AI_ONLY.has(region.toUpperCase()) : EUROPE_LANGS.has(lang.toLowerCase()));
};

const MAX_IMAGE_B64 = 1_400_000; // about 1 MB of image

/** Where Google's terms allow only the paid Gemini service: EEA, United Kingdom (and Crown Dependencies), Switzerland. */
const PAID_AI_ONLY = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB GG JE IM'.split(' '));
const EMAILS_PER_DAY = 300; // Gmail allows a few hundred a day
const str = (max: number) => z.string().max(max);
const optional = (max: number) => str(max).optional();

const Funding = z.enum(['savings', 'wages', 'pension', 'loan', 'credit_card', 'home', 'family', 'other']);
const PaymentSchema = z.object({
  id: str(64), amount: z.number().positive().max(1e9), currency: z.enum(['£', '$', 'C$', '€']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), method: str(60), purpose: str(120), funding: Funding,
});
const About = z.object({
  name: optional(60), username: optional(200), phone: optional(40), email: optional(120),
  website: optional(200), wallet: optional(120), business: optional(120), hasPhoto: z.boolean().optional(),
  location: optional(120), job: optional(120), howMet: optional(200), askedFor: optional(300),
});
const Facts = z.object({
  metInPerson: z.enum(['yes', 'no']).optional(),
  talkingFor: z.enum(['days', 'weeks', 'months', 'year']).optional(),
  movedApps: z.enum(['yes', 'no', 'unsure']).optional(),
});
export const CheckSchema = z.object({
  platform: optional(40),
  chatText: str(40_000).default(''),
  images: z.array(z.object({
    mediaType: z.literal('image/jpeg'), // the browser re-encodes every picture
    data: z.string().max(MAX_IMAGE_B64).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })).max(6).optional(),
  about: About.default({}),
  facts: Facts.default({}),
  asks: z.array(str(40)).max(40).default([]),
  funding: z.array(Funding).max(8).default([]),
  payments: z.array(PaymentSchema).max(500).optional(),
  aiConsent: z.boolean().default(false),
  imageConsent: z.boolean().default(false),
  askAI: z.boolean().default(false),
  fromPictures: z.boolean().default(false),
  ocrFailed: z.boolean().default(false),
  lowRead: z.boolean().default(false),
});

const HowSchema = z.object({
  read: z.enum(['gemini', 'device', 'typed', 'failed', 'none']),
  rules: z.number().int().min(0).max(60),
  ai: z.enum(['ran', 'not_needed', 'too_little', 'not_ticked', 'region', 'used_up', 'busy', 'unavailable']),
  correction: z.enum(['ran', 'not_needed', 'skipped', 'failed']).optional(),
  demo: z.boolean().optional(),
});

const CaseSchema = z.object({
  name: str(60),
  platform: optional(40),
  level: z.enum(['low', 'caution', 'stop', 'partial', 'unchecked']),
  flags: z.array(z.object({ id: str(40), quotes: z.array(str(220)).max(2) })).max(40),
  chatText: optional(40_000),
  payments: z.array(PaymentSchema).max(500).default([]),
  how: HowSchema.optional(),
});

const ShareSchema = z.object({
  personName: optional(60),
  level: z.enum(['low', 'caution', 'stop', 'partial', 'unchecked']),
  flags: z.array(z.object({ id: str(40), quotes: z.array(str(220)).max(2).default([]) })).max(40),
});

/** True for a JPEG that is already shrunk: the size is read from its frame header. */
export function isSmallJpeg(b: Buffer) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return false;
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) return false;
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = b.readUInt16BE(i + 5);
      const width = b.readUInt16BE(i + 7);
      return width > 0 && height > 0 && Math.max(width, height) <= 1600;
    }
    if (marker === 0xff) i += 1;
    else i += 2 + b.readUInt16BE(i + 2);
  }
  return false;
}

export function createApp(deps: Deps) {
  const { db, analyzer, mailer } = deps;
  const now = deps.now ?? (() => new Date());
  const aiLimit = deps.aiDailyLimit ?? 3;
  const aiCap = deps.aiGlobalCap ?? 100;
  // Without a secret, production turns sign-in and saving off. Locally a throwaway one is used.
  const secret = deps.secret || (deps.production ? '' : randomBytes(32).toString('hex'));
  const hashKey = secret || 'no-secret'; // only counters are hashed with this: sign-in is off without a secret
  const sha = (s: string) => createHmac('sha256', hashKey).update(s).digest('hex');
  const needSecret = () => { if (!secret) fail(503, 'Saving and sign-in are not set up on this server yet. You can still check a chat.'); };
  const log = deps.log ?? console.log;
  const app = new Hono().basePath('/api');

  const fail = (status: 400 | 401 | 403 | 404 | 415 | 429 | 503, message: string): never => {
    throw new HTTPException(status, { res: new Response(JSON.stringify({ error: message }), { status, headers: { 'Content-Type': 'application/json' } }) });
  };

  const ip = (c: Context) => {
    if (deps.trustProxy) {
      const fwd = c.req.header('x-real-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0].trim();
      if (fwd) return fwd;
    }
    return (c.env as { incoming?: { socket?: { remoteAddress?: string } } })?.incoming?.socket?.remoteAddress ?? 'local';
  };

  /** Fixed-window counter kept in the database, so it holds across serverless instances. */
  const memory = new Map<string, { count: number; resetsAt: number }>();
  async function allow(key: string, limit: number, windowMs: number): Promise<boolean> {
    const at = now().getTime();
    try {
      const [row] = await db.query<{ count: number }>(
        `INSERT INTO rate (key, count, resets_at) VALUES ($1, 1, $2)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN rate.resets_at < $3 THEN 1 ELSE rate.count + 1 END,
           resets_at = CASE WHEN rate.resets_at < $3 THEN $2 ELSE rate.resets_at END
         RETURNING count`,
        [sha(key), at + windowMs, at],
      );
      return row.count <= limit;
    } catch (err) {
      if (!(err instanceof DbUnavailable)) throw err;
      // No database: count in this instance's memory so the checker still has a limit.
      if (memory.size > 10_000) memory.clear();
      let entry = memory.get(key);
      if (!entry || entry.resetsAt < at) memory.set(key, (entry = { count: 0, resetsAt: at + windowMs }));
      return ++entry.count <= limit;
    }
  }
  async function limit(c: Context, name: string, perHour: number, userId?: string) {
    const ok = (await allow(`${name}:ip:${ip(c)}`, perHour, 3_600_000)) &&
      (!userId || (await allow(`${name}:user:${userId}`, perHour, 3_600_000)));
    if (!ok) fail(429, 'That is a lot of requests. Please wait a while and try again.');
  }

  // ---- AI allowance: counted per UTC day, so it resets at midnight UTC ----
  type Who = { id: string; email: string | null } | null;
  const day = () => now().toISOString().slice(0, 10);
  function aiCounters(c: Context, user: Who) {
    const d = day();
    const address = sha(`ai:${d}:ip:${ip(c)}`);
    // Signed in: your own allowance, plus a looser one per address so new accounts cannot multiply it.
    const mine = user?.email
      ? [{ key: sha(`ai:${d}:user:${user.id}`), limit: aiLimit }, { key: address, limit: aiLimit * 3 }]
      : [{ key: address, limit: aiLimit }];
    return { mine, global: { key: sha(`ai:${d}:global`), limit: aiCap } };
  }
  const restricted = (c: Context) => {
    const country = deps.trustProxy ? (c.req.header('x-vercel-ip-country') ?? '').toUpperCase() : '';
    if (country) return PAID_AI_ONLY.has(country);
    const zone = c.req.header('x-timezone') ?? '';
    // Unknown on the live site means "not allowed": this never fails open into Europe.
    return looksEuropean(zone, c.req.header('accept-language') ?? '') || (!!deps.trustProxy && !zone);
  };

  async function used(key: string) {
    const [row] = await db.query<{ count: number }>(`SELECT count FROM rate WHERE key = $1`, [key]);
    return row?.count ?? 0;
  }
  async function aiStatus(c: Context, user: Who): Promise<AiStatus> {
    const status = (state: AiStatus['state'], left = 0): AiStatus => ({ state, left, limit: aiLimit });
    if (restricted(c)) return status('region');
    if (!analyzer) return status('off');
    try {
      const { mine, global } = aiCounters(c, user);
      let left = aiLimit;
      for (const k of mine) left = Math.min(left, k.limit - (await used(k.key)));
      if (left <= 0) return status('used_up');
      return (await used(global.key)) >= global.limit ? status('busy_today', left) : status('ready', left);
    } catch (err) {
      if (err instanceof DbUnavailable) return status('off'); // the daily limits cannot be enforced
      throw err;
    }
  }
  /** Takes one from a counter only while it is below its limit. Safe when requests arrive together. */
  async function take({ key, limit }: { key: string; limit: number }) {
    if (limit <= 0) return false;
    const rows = await db.query(
      `INSERT INTO rate (key, count, resets_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET count = rate.count + 1 WHERE rate.count < $3
       RETURNING count`,
      [key, Date.parse(`${day()}T00:00:00Z`) + 86_400_000, limit],
    );
    return rows.length > 0;
  }
  const giveBack = (keys: { key: string }[]) =>
    Promise.all(keys.map((k) => db.query(`UPDATE rate SET count = count - 1 WHERE key = $1 AND count > 0`, [k.key]).catch(() => [])));
  async function reserve(c: Context, user: Who) {
    const { mine, global } = aiCounters(c, user);
    const taken: { key: string }[] = [];
    for (const counter of [...mine, global]) {
      if (await take(counter)) taken.push(counter);
      else {
        await giveBack(taken);
        return null;
      }
    }
    return taken;
  }

  async function currentUser(c: Context): Promise<{ id: string; email: string | null } | null> {
    const token = getCookie(c, COOKIE);
    if (!token) return null;
    const [u] = await db.query<{ id: string; email: string | null }>(
      `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha(token)],
    );
    return u ?? null;
  }
  /** For the checker, which must work even when the database does not. */
  const optionalUser = (c: Context) => currentUser(c).catch((err) => {
    if (err instanceof DbUnavailable) return null;
    throw err;
  });
  async function startSession(c: Context, userId: string) {
    needSecret();
    const token = randomBytes(32).toString('base64url');
    await db.query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
      [sha(token), userId, new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString()]);
    setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: !!deps.production, path: '/', maxAge: SESSION_DAYS * 86_400 });
  }
  /** A visitor only gets a server-side record when they choose to save something. */
  async function ensureUser(c: Context) {
    needSecret();
    const existing = await currentUser(c);
    if (existing) return existing;
    await limit(c, 'new-user', 20);
    const id = randomUUID();
    await db.query(`INSERT INTO users (id) VALUES ($1)`, [id]);
    await startSession(c, id);
    return { id, email: null };
  }

  async function body<T extends z.ZodTypeAny>(c: Context, schema: T): Promise<z.infer<T>> {
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) fail(400, 'Some of that information is too long or not in the right form.');
    return parsed.data as z.infer<T>;
  }

  app.use('*', secureHeaders());
  app.use('*', async (c, next) => {
    // Browsers cannot send cross-site JSON without permission, so this blocks forged form posts.
    if (['POST', 'PUT'].includes(c.req.method) && !c.req.header('content-type')?.startsWith('application/json')) fail(415, 'Send JSON.');
    c.header('Cache-Control', 'no-store');
    await next();
  });
  app.use('*', bodyLimit({ maxSize: 4_400_000, onError: (c) => c.json({ error: 'That is too large. Try fewer or smaller screenshots.' }, 413) }));

  app.onError((err, c) => {
    if (err instanceof HTTPException) return err.getResponse();
    if (err instanceof DbUnavailable) return c.json({ error: 'Saving and sign-in are not available right now. You can still check a chat.' }, 503);
    log(`Request failed: ${err.message}`); // message only: never log request bodies
    return c.json({ error: 'Something went wrong on our side. Please try again.' }, 500);
  });

  app.get('/status', async (c) => {
    let database = true;
    try {
      await db.query('SELECT 1');
    } catch {
      database = false;
    }
    const country = (deps.trustProxy && c.req.header('x-vercel-ip-country')?.toUpperCase()) || null;
    return c.json({ country, ai: await aiStatus(c, database ? await optionalUser(c) : null), email: !!mailer, saving: database && !!secret });
  });

  app.post('/check', async (c) => {
    const user = await optionalUser(c);
    await limit(c, 'check', 30, user?.id);
    const { aiConsent, ...input } = await body(c, CheckSchema);
    for (const img of input.images ?? []) {
      if (!isSmallJpeg(Buffer.from(img.data, 'base64'))) fail(400, 'I couldn’t open that picture. Please take a new screenshot of the chat and try again.');
    }
    // The AI is asked to read screenshots, or when the rules are unsure, and only with permission.
    // Words read from a screenshot that was kept on the device count as a screenshot too.
    const pictures = !!input.images?.length || (!!input.fromPictures && !aiConsent);
    let reason: { code: Blocked; text: string } | undefined;
    let blocked: How['ai'] | undefined;
    let reserved: { key: string }[] | null = null;
    if (pictures || assess(input).needsAI) {
      const agreed = pictures ? input.imageConsent : aiConsent;
      let { state } = await aiStatus(c, user);
      if (state === 'ready' && agreed) {
        reserved = await reserve(c, user);
        if (!reserved) state = (await aiStatus(c, user)).state;
      }
      if (!reserved) {
        const why: Record<AiStatus['state'], [How['ai'], Blocked, string]> = {
          region: ['region', 'region', 'The AI check is not available in your country'],
          used_up: ['used_up', 'used_up', 'You have used today’s AI checks. They come back at midnight UTC'],
          off: ['unavailable', 'unavailable', 'The AI check is not available right now'],
          busy_today: ['busy', 'used_up', 'Today’s AI checks for everyone are used up'],
          ready: ['not_ticked', 'not_agreed', 'You have not agreed to the AI check'],
        };
        const [shown, code, text] = why[state];
        blocked = shown;
        reason = { code, text };
      }
    }
    // Without a reserved check the pictures are not passed on at all.
    // A correction is part of this check: the person is not charged again, but it is a second call, so it
    // needs room under the day's limit for everyone.
    const mayCorrect = () => take(aiCounters(c, user).global).catch(() => false);
    const result = await runCheck({ ...input, imageConsent: input.imageConsent && !!reserved }, reserved ? analyzer : null, reason, { mayCorrect });
    if (reserved && !result.usedAI) await giveBack(reserved); // a failed AI call does not count
    if (blocked) result.how.ai = blocked;
    result.ai = await aiStatus(c, user);
    result.how = { ...result.how, left: result.ai.left, limit: result.ai.limit };
    return c.json(result); // nothing about the chat is stored
  });

  // ---- The scripted example of the checker. It takes no input, so no real chat can reach it, and it calls
  // no model and uses no allowance. ----
  app.post('/demo/fixloop', async (c) => {
    await limit(c, 'demo', 60);
    const scripted: Analyzer = async ({ correct }) => (correct ? DEMO_CORRECTION : DEMO_DRAFT);
    const result = await runCheck({ ...DEMO.input, askAI: true }, scripted);
    result.how.demo = true;
    return c.json(result);
  });

  // ---- Daily job: send due reminders and clear out expired records. Safe to call more than once. ----
  app.get('/cron', async (c) => {
    if (deps.cronSecret) {
      if (c.req.header('authorization') !== `Bearer ${deps.cronSecret}`) fail(401, 'Not allowed.');
    } else await limit(c, 'cron', 6);
    let sent = 0;
    if (mailer) {
      const due = await db.query<{ id: string; user_id: string; email: string; due_at: string }>(
        `DELETE FROM reminders r USING users u
         WHERE r.user_id = u.id AND r.id IN (SELECT id FROM reminders WHERE due_at <= $1 ORDER BY due_at LIMIT 20)
         RETURNING r.id, r.user_id, u.email, r.due_at`, [now().toISOString()]);
      for (const r of due) {
        try {
          await mailer.send({ to: r.email, subject: 'A gentle reminder before you send money', text: reminderText() });
          sent++;
        } catch {
          await db.query(`INSERT INTO reminders (id, user_id, due_at) VALUES ($1, $2, $3)`, [r.id, r.user_id, r.due_at]);
        }
      }
    }
    const at = now().toISOString();
    for (const table of ['sessions', 'login_codes', 'shares']) await db.query(`DELETE FROM ${table} WHERE expires_at < $1`, [at]);
    await db.query(`DELETE FROM rate WHERE resets_at < $1`, [now().getTime()]);
    return c.json({ ok: true, sent });
  });

  // ---- Sign-in with a one-time code ----
  app.get('/me', async (c) => c.json({ email: (await currentUser(c))?.email ?? null }));

  app.post('/auth/request', async (c) => {
    needSecret();
    await db.query('SELECT 1'); // sign-in needs the database: fail early and kindly
    await limit(c, 'auth', 8);
    const { email } = await body(c, z.object({ email: z.string().email().max(120).transform((e) => e.toLowerCase()) }));
    if (!mailer) fail(503, 'Sign-in by email is not set up on this server yet.');
    // Limits per address, so nobody can fill someone else's inbox with codes.
    if (!(await allow(`code-minute:${email}`, 1, 60_000))) fail(429, 'I just sent a code. Please wait a minute before asking again.');
    if (!(await allow(`code:${email}`, 4, 3_600_000))) fail(429, 'Too many codes for that address. Please wait an hour.');
    if (!(await allow(`code-day:${email}`, 8, 86_400_000))) fail(429, 'Too many codes for that address today. Please try again tomorrow.');
    if (!(await allow('mail-all', EMAILS_PER_DAY, 86_400_000))) fail(503, 'Email is very busy today. Please try again tomorrow.');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await db.query(
      `INSERT INTO login_codes (email, code_hash, expires_at, attempts) VALUES ($1, $2, $3, 0)
       ON CONFLICT (email) DO UPDATE SET code_hash = $2, expires_at = $3, attempts = 0`,
      [email, sha(code), new Date(now().getTime() + 10 * 60_000).toISOString()],
    );
    try {
      await mailer!.send({ to: email, subject: 'Your Second Look sign-in code', text: `Your sign-in code is ${code}\n\nIt works for 10 minutes. Never give this code to anyone who asks for it.` });
    } catch {
      fail(503, 'I could not send the email just now. Please try again in a few minutes.');
    }
    return c.json({ sent: true });
  });

  app.post('/auth/verify', async (c) => {
    await limit(c, 'verify', 20);
    const { email, code } = await body(c, z.object({ email: z.string().max(120).transform((e) => e.toLowerCase()), code: z.string().regex(/^\d{6}$/) }));
    const [row] = await db.query<{ code_hash: string }>(
      `UPDATE login_codes SET attempts = attempts + 1 WHERE email = $1 AND expires_at > now() AND attempts < 5 RETURNING code_hash`, [email]);
    if (!row || !timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(sha(code)))) fail(401, 'That code did not work. Ask for a new one.');
    await db.query(`DELETE FROM login_codes WHERE email = $1`, [email]);

    const current = await currentUser(c);
    const [existing] = await db.query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [email]);
    let userId = existing?.id;
    if (!userId) {
      if (current && !current.email) userId = current.id;
      else {
        userId = randomUUID();
        await db.query(`INSERT INTO users (id) VALUES ($1)`, [userId]);
      }
      await db.query(`UPDATE users SET email = $1 WHERE id = $2`, [email, userId]);
    } else if (current && !current.email && current.id !== userId) {
      // Bring along what was saved before signing in.
      for (const table of ['cases', 'trusted', 'shares', 'reminders']) await db.query(`UPDATE ${table} SET user_id = $1 WHERE user_id = $2`, [userId, current.id]);
      await db.query(`DELETE FROM sessions WHERE user_id = $1`, [current.id]);
      await db.query(`DELETE FROM users WHERE id = $1`, [current.id]);
    }
    await startSession(c, userId);
    return c.json({ email });
  });

  app.post('/auth/signout', async (c) => {
    const token = getCookie(c, COOKIE);
    if (token) await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [sha(token)]);
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  // ---- Saved cases (only when the user chooses to save) ----
  app.get('/cases', async (c) => {
    const user = await currentUser(c);
    if (!user) return c.json({ cases: [] });
    const rows = await db.query<{ id: string; data: object; updated_at: string }>(
      `SELECT id, data, updated_at FROM cases WHERE user_id = $1 ORDER BY updated_at DESC`, [user.id]);
    return c.json({ cases: rows.map((r) => ({ id: r.id, updatedAt: r.updated_at, ...r.data })) });
  });

  const cleanCase = (data: z.infer<typeof CaseSchema>) => ({
    ...data,
    name: maskSecrets(data.name).text,
    chatText: data.chatText === undefined ? undefined : maskSecrets(data.chatText).text,
    flags: data.flags.map((f) => ({ id: f.id, quotes: f.quotes.map((q) => maskSecrets(q).text) })),
    payments: data.payments.map((p) => ({ ...p, method: maskSecrets(p.method).text, purpose: maskSecrets(p.purpose).text })),
  });

  app.post('/cases', async (c) => {
    const data = cleanCase(await body(c, CaseSchema));
    const user = await ensureUser(c);
    const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM cases WHERE user_id = $1`, [user.id]);
    if (n >= 50) fail(400, 'You have 50 saved cases. Delete one first.');
    const id = randomUUID();
    await db.query(`INSERT INTO cases (id, user_id, data) VALUES ($1, $2, $3)`, [id, user.id, JSON.stringify(data)]);
    return c.json({ id });
  });

  app.put('/cases/:id', async (c) => {
    const data = cleanCase(await body(c, CaseSchema));
    const user = await currentUser(c);
    const rows = user ? await db.query(`UPDATE cases SET data = $1, updated_at = now() WHERE id = $2 AND user_id = $3 RETURNING id`, [JSON.stringify(data), c.req.param('id'), user.id]) : [];
    if (!rows.length) fail(404, 'I could not find that case.');
    return c.json({ ok: true });
  });

  app.delete('/cases/:id', async (c) => {
    const user = await currentUser(c);
    if (user) await db.query(`DELETE FROM cases WHERE id = $1 AND user_id = $2`, [c.req.param('id'), user.id]);
    return c.json({ ok: true });
  });

  // ---- Trusted people ----
  app.get('/trusted', async (c) => {
    const user = await currentUser(c);
    return c.json({ people: user ? await db.query(`SELECT id, name, email FROM trusted WHERE user_id = $1 ORDER BY name`, [user.id]) : [] });
  });
  app.post('/trusted', async (c) => {
    const data = await body(c, z.object({ name: str(60).min(1), email: z.union([z.string().email().max(120), z.literal('')]).optional() }));
    const user = await ensureUser(c);
    const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM trusted WHERE user_id = $1`, [user.id]);
    if (n >= 5) fail(400, 'You can add up to 5 trusted people.');
    await db.query(`INSERT INTO trusted (id, user_id, name, email) VALUES ($1, $2, $3, $4)`, [randomUUID(), user.id, data.name, data.email || null]);
    return c.json({ ok: true });
  });
  app.delete('/trusted/:id', async (c) => {
    const user = await currentUser(c);
    if (user) await db.query(`DELETE FROM trusted WHERE id = $1 AND user_id = $2`, [c.req.param('id'), user.id]);
    return c.json({ ok: true });
  });

  // ---- Read-only summary links ----
  app.post('/shares', async (c) => {
    const data = await body(c, ShareSchema);
    const user = await ensureUser(c);
    await limit(c, 'share', 20, user.id);
    // Titles and explanations come from our catalogue, so a link cannot be used to publish free text.
    const flags = data.flags.filter((f) => FLAG_BY_ID.has(f.id)).map((f) => ({ id: f.id, quotes: f.quotes.map((q) => maskSecrets(q).text) }));
    const snapshot = { level: data.level, personName: data.personName && maskSecrets(data.personName).text, flags, createdAt: new Date().toISOString() };
    const token = randomBytes(24).toString('base64url');
    const id = randomUUID();
    await db.query(`INSERT INTO shares (token_hash, id, user_id, data, expires_at) VALUES ($1, $2, $3, $4, $5)`,
      [sha(token), id, user.id, JSON.stringify(snapshot), new Date(Date.now() + SHARE_DAYS * 86_400_000).toISOString()]);
    return c.json({ token, id, days: SHARE_DAYS });
  });
  app.get('/shares/:token', async (c) => {
    await limit(c, 'view', 120);
    const [row] = await db.query<{ data: object }>(`SELECT data FROM shares WHERE token_hash = $1 AND expires_at > now()`, [sha(c.req.param('token'))]);
    if (!row) fail(404, 'This link has expired or was turned off.');
    return c.json(row.data);
  });
  app.delete('/shares/:id', async (c) => {
    const user = await currentUser(c);
    if (user) await db.query(`DELETE FROM shares WHERE id = $1 AND user_id = $2`, [c.req.param('id'), user.id]);
    return c.json({ ok: true });
  });

  // ---- Email (signed-in only, so the server cannot be used to email strangers anonymously) ----
  async function signedIn(c: Context) {
    const user = await currentUser(c);
    if (!user?.email) fail(401, 'Please sign in with your email first.');
    if (!mailer) fail(503, 'Email is not set up on this server.');
    return user as { id: string; email: string };
  }

  app.post('/reminder', async (c) => {
    await body(c, z.object({}));
    const user = await signedIn(c);
    await limit(c, 'mail', 5, user.id);
    const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM reminders WHERE user_id = $1`, [user.id]);
    if (n >= 3) fail(400, 'You already have reminders waiting.');
    await db.query(`INSERT INTO reminders (id, user_id, due_at) VALUES ($1, $2, $3)`, [randomUUID(), user.id, new Date(now().getTime() + 24 * 3_600_000).toISOString()]);
    return c.json({ ok: true });
  });

  app.post('/share-email', async (c) => {
    const { trustedId, token } = await body(c, z.object({ trustedId: str(64), token: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/) }));
    const user = await signedIn(c);
    await limit(c, 'mail', 5, user.id);
    if (!(await allow('mail-all', EMAILS_PER_DAY, 86_400_000))) fail(503, 'Email is very busy today. Please try again tomorrow.');
    const [person] = await db.query<{ email: string | null }>(`SELECT email FROM trusted WHERE id = $1 AND user_id = $2`, [trustedId, user.id]);
    const [share] = await db.query(`SELECT 1 FROM shares WHERE token_hash = $1 AND user_id = $2 AND expires_at > now()`, [sha(token), user.id]);
    if (!person?.email || !share) fail(404, 'I could not find that person or summary.');
    await mailer!.send({
      to: person!.email!, subject: 'Can you take a second look with me?',
      text: `${user.email} would like your opinion before sending money to someone they met online.\n\nRead the summary here:\n${deps.appUrl ?? 'http://localhost:5173'}/shared/${token}\n\nPlease be kind. If you did not expect this, you can ignore it.`,
    });
    return c.json({ ok: true });
  });

  // ---- Delete my data ----
  app.delete('/me', async (c) => {
    const user = await currentUser(c);
    if (user) {
      for (const table of ['cases', 'trusted', 'shares', 'reminders', 'sessions']) await db.query(`DELETE FROM ${table} WHERE user_id = $1`, [user.id]);
      if (user.email) await db.query(`DELETE FROM login_codes WHERE email = $1`, [user.email]);
      await db.query(`DELETE FROM users WHERE id = $1`, [user.id]);
    }
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  return app;
}
