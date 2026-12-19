// Builds the app from environment variables. Used by the local server and by the serverless entry.
// Nothing here may throw when a key or the database is missing.
import { createAnalyzer } from './ai.js';
import { createApp } from './app.js';
import { createDb } from './db.js';
import { createMailer } from './mail.js';

const count = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return value?.trim() && Number.isInteger(n) && n >= 0 ? n : fallback;
};

export async function buildApp() {
  const env = process.env;
  const production = env.NODE_ENV === 'production' || !!env.VERCEL;
  // A preview deployment has its own address; links in its emails should point back to it.
  const appUrl = env.VERCEL_ENV === 'preview' && env.VERCEL_URL ? `https://${env.VERCEL_URL}` : env.APP_URL || 'http://localhost:5173';
  if (!env.DATABASE_URL) console.log('Saving and sign-in are off. Set DATABASE_URL.');
  if (production && !env.SESSION_SECRET) console.log('Saving and sign-in are off. Set SESSION_SECRET.');
  if (!env.GEMINI_API_KEY) console.log('The AI layer is off (GEMINI_API_KEY is not set). The rule-based check still works.');
  return createApp({
    db: createDb(env.DATABASE_URL),
    analyzer: env.GEMINI_API_KEY ? createAnalyzer(env.GEMINI_API_KEY, { model: env.GEMINI_MODEL }) : null,
    mailer: createMailer(env, appUrl),
    secret: env.SESSION_SECRET,
    cronSecret: env.CRON_SECRET,
    aiDailyLimit: count(env.AI_DAILY_LIMIT_PER_USER, 3),
    aiGlobalCap: count(env.AI_GLOBAL_DAILY_CAP, 100),
    production,
    trustProxy: !!env.VERCEL || env.TRUST_PROXY === '1',
    appUrl,
  });
}
