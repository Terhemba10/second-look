// Scores the screenshot run, and optionally asks the real AI.
//   npm run campaign:score                 on-device reading + rules (no network)
//   npm run campaign:score -- --real 60    also up to 60 real Gemini calls (needs GEMINI_API_KEY in .env)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createAnalyzer } from '../../server/ai';
import { runCheck } from '../../server/check';
import { norm } from '../../shared/evidence';
import type { CheckInput, CheckResult, Image } from '../../shared/types';
import { loadCases, pasted } from './cases';

const dir = join(import.meta.dirname, 'shots');
interface Shot { id: string; set: string; expect: 'stop' | 'warn' | 'ok'; app: string; variant: string; files: string[]; lines: { from: 'them' | 'me'; time?: string; text: string }[] }
const manifest: Shot[] = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const ocr: { results: { id: string; text: string; ms: number }[]; slow: { id: string; ms: number }[]; errors: string[] } = JSON.parse(readFileSync(join(dir, 'ocr.json'), 'utf8'));

const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []);
const input = (chatText: string, extra: Partial<CheckInput> = {}): CheckInput => ({ chatText, about: {}, facts: {}, asks: [], funding: [], ...extra });
const shown = (r: CheckResult) => (r.level === 'partial' && r.soFar && r.soFar !== 'low' ? r.soFar : r.level);
const passes = (expect: Shot['expect'], level: string) => (expect === 'stop' ? level === 'stop' : expect === 'warn' ? level === 'stop' || level === 'caution' : level !== 'stop');
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : 'n/a');

/** Share of the chat's words that were read. */
function textScore(truth: Shot['lines'], text: string) {
  const have = new Map<string, number>();
  for (const w of words(text)) have.set(w, (have.get(w) ?? 0) + 1);
  const all = truth.flatMap((l) => words(l.text));
  let hit = 0;
  for (const w of all) if (have.get(w)) { hit++; have.set(w, have.get(w)! - 1); }
  return { hit, total: all.length };
}
/** For each real message, was the line holding most of its words given the right sender? */
function speakerScore(truth: Shot['lines'], lines: { who: 'me' | 'them' | 'none'; text: string }[]) {
  let right = 0, wrong = 0, none = 0;
  for (const t of truth) {
    const w = new Set(words(t.text));
    const best = lines.map((l) => ({ l, n: words(l.text).filter((x) => w.has(x)).length })).sort((a, b) => b.n - a.n)[0];
    if (!best || best.n < Math.min(2, w.size)) none++;
    else if (best.l.who === t.from) right++;
    else if (best.l.who === 'none') none++;
    else wrong++;
  }
  return { right, wrong, none };
}
const ocrLines = (text: string) => text.split('\n').map((l) => ({ who: l.startsWith('Me: ') ? 'me' as const : l.startsWith('Them: ') ? 'them' as const : 'none' as const, text: l.replace(/^(Me|Them): /, '') }));

// ---- path B: on-device reading, then rules ----
const rows: any[] = [];
for (const m of manifest) {
  const o = ocr.results.find((x) => x.id === m.id)!;
  const r = await runCheck(input(o.text, { fromPictures: true, ocrFailed: !o.text }), null);
  rows.push({ ...m, lines: undefined, text: textScore(m.lines, o.text), who: speakerScore(m.lines, ocrLines(o.text)), level: shown(r), pass: passes(m.expect, shown(r)), ms: o.ms });
}
const sum = (f: (r: any) => number, list = rows) => list.reduce((n, r) => n + f(r), 0);
const block = (name: string, list: any[]) => {
  const scam = list.filter((r) => r.expect !== 'ok'), ok = list.filter((r) => r.expect === 'ok');
  return `| ${name} | ${list.length} | ${pct(sum((r) => r.text.hit, list), sum((r) => r.text.total, list))} | ${pct(sum((r) => r.who.right, list), sum((r) => r.who.right + r.who.wrong + r.who.none, list))} | ${sum((r) => r.who.wrong, list)} | ${scam.filter((r) => r.level === 'stop' || r.level === 'caution').length}/${scam.length} | ${ok.filter((r) => r.level === 'stop').length}/${ok.length} |`;
};
const groups = (key: 'variant' | 'app' | 'set') => [...new Set(rows.map((r) => r[key]))].map((v) => block(v, rows.filter((r) => r[key] === v))).join('\n');
const both = rows.filter((r) => new Set(manifest.find((m) => m.id === r.id)!.lines.map((l) => l.from)).size === 2);
const head = '| Group | Chats | Words read | Sender right | Sender wrong | Scams Stop/Caution | Ordinary given Stop |\n|---|---|---|---|---|---|---|';
const times = rows.map((r) => r.ms).sort((a, b) => a - b);
let out = `# Screenshot results: read on the device, then rules

${head}
${block('All', rows)}
${groups('set')}
${groups('app')}
${groups('variant')}

Sender labels are only given when a picture shows both sides. On those ${both.length} chats: right ${pct(sum((r) => r.who.right, both), sum((r) => r.who.right + r.who.wrong + r.who.none, both))}, wrong ${sum((r) => r.who.wrong, both)}; the rest are left unlabelled.

Reading time, this computer: middle ${(times[times.length >> 1] / 1000).toFixed(1)}s, slowest ${(times.at(-1)! / 1000).toFixed(1)}s.
Slow phone (4x slower processor, slow 4G, nothing cached): ${ocr.slow.map((s) => `${s.id} ${(s.ms / 1000).toFixed(1)}s`).join(', ')}.
Page errors: ${ocr.errors.length}.
Missed or wrong (tuning screenshots only): ${rows.filter((r) => !r.pass && r.set === 'tuning').map((r) => `${r.id} (${r.app}, ${r.variant}) expected ${r.expect}, got ${r.level}`).join('; ') || 'none'}
`;
writeFileSync(join(import.meta.dirname, 'last-screenshots.md'), out);
console.log(out);

// ---- paths C and D with the real AI ----
const budget = process.argv.includes('--real') ? Math.min(60, Number(process.argv[process.argv.indexOf('--real') + 1]) || 0) : 0;
if (budget) {
  process.loadEnvFile(join(import.meta.dirname, '../../.env'));
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  let calls = 0, stopped = '';
  const counted = createAnalyzer(key, { fetcher: async (url, init) => {
    calls++;
    const res = await fetch(url, init);
    if (res.status === 429) stopped = 'rate limited (429)';
    return res;
  } });
  const image = (f: string): Image => ({ mediaType: f.endsWith('.png') ? 'image/png' : 'image/jpeg', data: readFileSync(join(dir, f)).toString('base64') });
  const cacheFile = join(dir, 'gemini.json');
  const cache: Record<string, unknown> = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
  const holdout = new Map(loadCases('holdout').map((c) => [c.id, c]));

  // Priority: hold-out scams, then long and hard pictures, then one of each kind, then pasted text.
  const pictures = [
    ...manifest.filter((m) => m.id.startsWith('long')),
    ...manifest.filter((m) => m.set === 'holdout' && m.expect !== 'ok'),
    ...manifest.filter((m) => m.set === 'tuning' && ['blurry', 'lowlight', 'blackbox', 'cropped'].includes(m.variant)),
    ...manifest.filter((m) => m.set === 'holdout' && m.expect === 'ok'),
  ].slice(0, Math.ceil(budget * 0.7));
  const texts = [...holdout.values()].filter((c) => c.expect !== 'ok');
  const jobs = [...pictures.map((p) => ({ path: 'C', id: p.id, set: p.set, expect: p.expect, shot: p })), ...texts.map((c) => ({ path: 'D', id: c.id, set: 'holdout', expect: c.expect, shot: undefined }))];

  const done: any[] = [];
  for (const job of jobs) {
    if (stopped || calls >= budget) break;
    const o = ocr.results.find((x) => x.id === job.id);
    const chat = job.shot ? o!.text : pasted(holdout.get(job.id)!);
    const images = job.shot?.files.map(image);
    const started = Date.now();
    const r = await runCheck(input(chat, { aiConsent: true, askAI: true, ...(images ? { images, imageConsent: true, fromPictures: true } : {}) }), counted);
    const ms = Date.now() - started;
    if (!r.usedAI) { done.push({ ...job, shot: undefined, failed: r.fallbackReason ?? 'AI did not run', level: shown(r), pass: passes(job.expect, shown(r)), ms }); continue; }
    const read = r.transcript ?? [];
    done.push({
      ...job, shot: undefined, failed: '', level: shown(r), pass: passes(job.expect, shown(r)), ms,
      text: job.shot ? textScore(job.shot.lines, read.map((t) => t.text).join('\n')) : undefined,
      who: job.shot ? speakerScore(job.shot.lines, read.map((t) => ({ who: t.speaker === 'unknown' ? 'none' as const : t.speaker, text: t.text }))) : undefined,
      times: read.filter((t) => t.time).length, messages: read.length,
      quotesOk: r.flags.every((f) => f.quotes.length && f.quotes.every((q) => norm(`${chat} ${read.map((t) => t.text).join(' ')}`).includes(norm(q.replace(/^…|…$/g, ''))))),
      summary: r.story.summary, transcript: read, flags: r.flags.map((f) => ({ id: f.id, quotes: f.quotes, speakers: f.speakers })), how: r.how,
    });
    cache[`${job.path}:${job.id}`] = done.at(-1);
    writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
    await new Promise((r) => setTimeout(r, 4500)); // stay under the free tier's per-minute limit
  }
  const good = done.filter((d) => !d.failed);
  const pics = good.filter((d) => d.path === 'C');
  const t = good.map((d) => d.ms).sort((a, b) => a - b);
  const total = (f: (d: any) => number) => pics.reduce((n, d) => n + f(d), 0);
  const line = (name: string, list: typeof done) => `| ${name} | ${list.length} | ${list.filter((d) => d.pass).length} | ${list.filter((d) => !d.pass).map((d) => `${d.id} (${d.level})`).join(', ') || '-'} |`;
  const real = `# Real Gemini results (fictional data)

Real requests sent to Google: ${calls}. Checks answered by the AI: ${good.length}. Checks where it failed and the rules answered: ${done.length - good.length}${stopped ? `. Stopped early: ${stopped}` : ''}.${done.filter((d) => d.failed).map((d) => `\n- ${d.path}:${d.id} ${d.failed} after ${(d.ms / 1000).toFixed(1)}s`).join('')}

| Path | Checks | Passed | Not passed |
|---|---|---|---|
${line('C screenshot, tuning', done.filter((d) => d.path === 'C' && d.set === 'tuning'))}
${line('C screenshot, hold-out', done.filter((d) => d.path === 'C' && d.set === 'holdout'))}
${line('D pasted text, hold-out', done.filter((d) => d.path === 'D'))}

Screenshots read by the AI: words read ${pct(total((d) => d.text.hit), total((d) => d.text.total))}, sender right ${pct(total((d) => d.who.right), total((d) => d.who.right + d.who.wrong + d.who.none))} (wrong ${total((d) => d.who.wrong)}), messages with a time ${pct(total((d) => d.times), total((d) => d.messages))}.
Every flag quote found in the text: ${good.every((d) => (d as any).quotesOk) ? 'yes' : 'NO'}.
Time per check: middle ${((t[t.length >> 1] ?? 0) / 1000).toFixed(1)}s, slowest ${((t.at(-1) ?? 0) / 1000).toFixed(1)}s.
`;
  writeFileSync(join(import.meta.dirname, 'last-gemini.md'), real);
  console.log(real);
}
