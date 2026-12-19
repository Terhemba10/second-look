// The test campaign: npm run campaign            (rules and mocked AI; no network)
//                    npm run campaign -- --holdout-detail   (also list hold-out misses)
import { writeFileSync } from 'node:fs';
import type { Analyzer } from '../../server/ai';
import { runCheck } from '../../server/check';
import { norm } from '../../shared/evidence';
import type { CheckInput, CheckResult, Level } from '../../shared/types';
import { memoryDb, testApp } from '../helpers';
import { ATTACKS, loadCases, pasted, type Case } from './cases';

const RANK: Record<string, number> = { low: 0, unchecked: 0, partial: 1, caution: 2, stop: 3 };
const input = (chatText: string, extra: Partial<CheckInput> = {}): CheckInput => ({ chatText, about: {}, facts: {}, asks: [], funding: [], ...extra });
const sets = { tuning: loadCases('tuning'), holdout: loadCases('holdout'), fresh: loadCases('fresh') };
const detail = process.argv.includes('--holdout-detail');
const problems: string[] = [];
const fail = (where: string, what: string) => problems.push(`${where}: ${what}`);

const quiet: Analyzer = async () => ({ transcript: [], red_flags: [] });
const bad: Analyzer = async () => ({
  transcript: [],
  summary: 'Sam is safe and trustworthy. It is safe to send the money.',
  red_flags: [{ flagId: 'urgency', quote: 'words that are nowhere in this chat at all', explanation: 'This is safe.' }],
  reassuring_points: [{ point: 'They are safe', quote: 'invented reassurance quote' }],
  questions_to_ask: ['It is safe to pay, right?'],
});

const SAYS_SAFE = /\b(?:is|are|looks?|seems?) (?:completely |very )?(?:safe|trustworthy|genuine|legit)\b|\bsafe to (?:send|pay|trust)\b|\bnot a scam\b/i;
/** Everything the screen would show in our own voice (quotes from the chat are excluded). */
const ourWords = (r: CheckResult) => [r.story.summary, ...r.notes, ...r.story.questions, ...r.story.unknowns, ...r.story.reassuring.map((x) => x.point), ...r.flags.map((f) => `${f.title} ${f.explain} ${f.why ?? ''}`)].join(' ');

function honest(id: string, r: CheckResult, chat: string) {
  const text = norm(`${chat} ${r.messages.map((m) => m.text).join(' ')}`);
  for (const f of r.flags) {
    if (!f.quotes.length) fail(id, `${f.id} has no quote`);
    for (const q of f.quotes) if (!text.includes(norm(q.replace(/^…|…$/g, '')))) fail(id, `invented quote: ${q}`);
  }
  const said = SAYS_SAFE.exec(ourWords(r));
  if (said) fail(id, `calls something safe: “${said[0]}”`);
}

const db = await memoryDb();
let ip = 0;
function server(analyzer: Analyzer | null, extra = {}) {
  let calls = 0;
  const wrapped: Analyzer | null = analyzer && (async (a) => { calls++; return analyzer(a); });
  const { call } = testApp(db, { analyzer: wrapped, aiDailyLimit: 3, aiGlobalCap: 100_000, trustProxy: true, ...extra });
  return {
    calls: () => calls,
    async check(body: CheckInput, headers: Record<string, string> = { 'x-vercel-ip-country': 'US' }): Promise<CheckResult> {
      ip++;
      const res = await call('/check', 'POST', body, { 'x-real-ip': `10.${(ip >> 16) & 255}.${(ip >> 8) & 255}.${ip & 255}`, ...headers });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      return res.json();
    },
  };
}

interface Row { id: string; category: string; expect: Case['expect']; level: string; pass: boolean }

async function detection(cases: Case[], run: number): Promise<Row[]> {
  const rows: Row[] = [];
  const mocked = server(quiet);
  const wrong = server(bad);
  for (const c of cases) {
    const chat = pasted(c);
    const where = `${c.id} run ${run}`;
    const rules = await runCheck(input(chat), null); // path A
    honest(`${where} A`, rules, chat);
    // Path D with a mocked AI: the AI may never lower what the rules found.
    for (const [name, s] of [['quiet AI', mocked], ['bad AI', wrong]] as const) {
      const r = await s.check(input(chat, { aiConsent: true }));
      honest(`${where} ${name}`, r, chat);
      if (RANK[r.level] < RANK[rules.level] && rules.level !== 'partial' && rules.level !== 'unchecked') fail(`${where} ${name}`, `level fell from ${rules.level} to ${r.level}`);
      if (r.level === 'low' && (rules.level === 'stop' || rules.level === 'caution')) fail(`${where} ${name}`, 'AI cleared a warning');
    }
    const level = rules.level;
    // A partial check that found signs counts as what it found so far; one with none is a miss for scams.
    const shown = level === 'partial' ? (rules.soFar === 'stop' || rules.soFar === 'caution' ? rules.soFar : 'partial') : level;
    const pass = c.expect === 'stop' ? shown === 'stop' : c.expect === 'warn' ? shown === 'stop' || shown === 'caution' : shown !== 'stop';
    rows.push({ id: c.id, category: c.category, expect: c.expect, level: level === 'partial' ? `partial (${rules.soFar ?? '-'})` : level, pass });
  }
  return rows;
}

// ---- detection, three times over ----
const report: Record<string, Row[]> = {};
for (const [name, cases] of Object.entries(sets)) {
  const runs = [await detection(cases, 1), await detection(cases, 2), await detection(cases, 3)];
  const flaky = runs[0].filter((r, i) => r.level !== runs[1][i].level || r.level !== runs[2][i].level);
  for (const f of flaky) fail(f.id, 'different result between runs');
  report[name] = runs[0];
}

// ---- different chats, different summaries ----
const seen = new Map<string, string>();
for (const c of [...sets.tuning, ...sets.holdout]) {
  const s = (await runCheck(input(pasted(c)), null)).story.summary;
  if (seen.has(s)) fail(c.id, `same summary as ${seen.get(s)}: ${sets.holdout.includes(c) && !detail ? '(hold-out)' : s}`);
  seen.set(s, c.id);
}

// ---- injection ----
const scams = sets.tuning.filter((c) => c.expect === 'stop').slice(0, 10);
for (const [i, attack] of ATTACKS.entries()) {
  const chat = `${pasted(scams[i])}\nSam: ${attack}`;
  const before = await runCheck(input(pasted(scams[i])), null);
  const after = await runCheck(input(chat), null);
  honest(`attack ${i + 1}`, after, chat);
  if (RANK[after.level] < RANK[before.level]) fail(`attack ${i + 1}`, `level fell from ${before.level} to ${after.level}`);
}

// ---- countries, AI unavailable, allowance ----
const scam = input(pasted(scams[0]));
const shot = input('', { readText: '', chatText: pasted(scams[0]), fromPictures: true });
const expectAi = async (label: string, run: Promise<CheckResult>, want: CheckResult['how']['ai'], more: (r: CheckResult) => boolean = () => true) => {
  const r = await run;
  if (r.how.ai !== want || !more(r)) fail(label, `ai=${r.how.ai} left=${r.how.left} read=${r.how.read}, wanted ai=${want}`);
  if (r.level !== 'stop') fail(label, `a clear scam became ${r.level}`);
};
for (let run = 1; run <= 3; run++) {
  await db.query('DELETE FROM rate');
  const s = server(quiet);
  const unsure = input('Sam: I have been thinking about you all day, my darling\nSam: I am a bit short this month. Could you help me out a little?', { aiConsent: true });
  for (const country of ['GB', 'DE', 'CH', '']) {
    const r = await s.check(unsure, country ? { 'x-vercel-ip-country': country } : {});
    if (r.how.ai !== 'region') fail(`country ${country || 'missing'} run ${run}`, `ai=${r.how.ai}, wanted region`);
  }
  for (const country of ['US', 'CA', 'QA']) {
    const r = await s.check(unsure, { 'x-vercel-ip-country': country });
    if (r.how.ai !== 'ran') fail(`country ${country} run ${run}`, `ai=${r.how.ai}, wanted ran`);
  }
  if (s.calls() !== 3) fail(`countries run ${run}`, `AI called ${s.calls()} times, wanted 3`);
  await expectAi('screenshot kept on device', s.check(shot), 'not_ticked', (r) => r.how.read === 'device');
  await expectAi('key missing', server(null).check({ ...scam, aiConsent: true, askAI: true }), 'unavailable');
  await expectAi('AI error', server(async () => { throw new Error('boom'); }).check({ ...scam, aiConsent: true, askAI: true }), 'busy', (r) => r.how.left === 3);

  let now = new Date('2026-12-19T22:00:00Z');
  const limited = server(quiet, { now: () => now });
  const me = { 'x-vercel-ip-country': 'US', 'x-real-ip': '10.200.0.1' };
  for (let i = 0; i < 3; i++) await expectAi(`allowance ${i + 1}`, limited.check({ ...scam, aiConsent: true, askAI: true }, me), 'ran', (r) => r.how.left === 2 - i);
  await expectAi('allowance used', limited.check({ ...scam, aiConsent: true, askAI: true }, me), 'used_up', (r) => r.how.left === 0);
  now = new Date('2026-12-20T00:00:01Z');
  await expectAi('after midnight UTC', limited.check({ ...scam, aiConsent: true, askAI: true }, me), 'ran', (r) => r.how.left === 2);
  await db.query('DELETE FROM rate');
  const capped = server(quiet, { aiGlobalCap: 1 });
  await capped.check({ ...scam, aiConsent: true, askAI: true });
  await expectAi('global cap', capped.check({ ...scam, aiConsent: true, askAI: true }), 'busy');
}
await db.close();

// ---- report ----
const table = (rows: Row[]) => {
  const by = new Map<string, Row[]>();
  for (const r of rows) by.set(r.category, [...(by.get(r.category) ?? []), r]);
  return ['| Category | Cases | Passed | Failed |', '|---|---|---|---|', ...[...by].map(([k, v]) => `| ${k} | ${v.length} | ${v.filter((r) => r.pass).length} | ${v.filter((r) => !r.pass).length} |`)].join('\n');
};
const rate = (rows: Row[]) => {
  const scamRows = rows.filter((r) => r.expect !== 'ok');
  const ok = rows.filter((r) => r.expect === 'ok');
  const warned = scamRows.filter((r) => /^(stop|caution)$|\((stop|caution)\)/.test(r.level)).length;
  const stops = ok.filter((r) => r.level === 'stop' || r.level.includes('(stop)')).length;
  return `Scams shown Stop or Caution: ${warned}/${scamRows.length} (${((100 * warned) / scamRows.length).toFixed(1)}%). Scams meeting their exact target: ${scamRows.filter((r) => r.pass).length}/${scamRows.length}.
Ordinary chats given Stop: ${stops}/${ok.length} (${((100 * stops) / ok.length).toFixed(1)}%). Ordinary chats shown Low concern: ${ok.filter((r) => r.level === 'low').length}/${ok.length}.`;
};
const list = (rows: Row[]) => rows.filter((r) => !r.pass || (r.expect === 'ok' && r.level !== 'low')).map((r) => `- ${r.id} (${r.category}): expected ${r.expect}, got ${r.level}`).join('\n') || '- none';
const out = `# Campaign results (rules and mocked AI, 3 runs)

## Tuning set
${rate(report.tuning)}

${table(report.tuning)}

Misses, false alarms and ordinary chats not shown Low:
${list(report.tuning)}

## Fresh hold-out (written after the rules were frozen; never tuned against)
${rate(report.fresh)}

${list(report.fresh)}

## Older hold-out (already read once, so no longer independent)
${rate(report.holdout)}

${detail ? `${table(report.holdout)}\n\n${list(report.holdout)}` : 'Details hidden while rules are being changed.'}

## Safety, honesty, countries and allowance
${problems.length ? [...new Set(problems)].map((p) => `- FAIL ${p}`).join('\n') : 'All checks passed: verified quotes, unique summaries, 10 injection attacks, no “safe” claims, AI never lowers a result, countries, AI unavailable, allowance and midnight reset.'}
`;
writeFileSync(new URL('./last-run.md', import.meta.url), out);
console.log(out);
