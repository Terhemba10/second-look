// Real Gemini checks, to measure how often a check ends without an AI answer.
//   npx tsx tests/campaign/reliability.ts 30        (needs GEMINI_API_KEY in .env and the drawn screenshots)
// Half are screenshots and half pasted text, all fictional. Nothing but timings and outcomes is printed.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createAnalyzer, type Attempt } from '../../server/ai';
import { runCheck } from '../../server/check';
import type { CheckInput, Image } from '../../shared/types';
import { loadCases, pasted } from './cases';

process.loadEnvFile(join(import.meta.dirname, '../../.env'));
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('GEMINI_API_KEY is not set');
const wanted = Math.min(30, Number(process.argv[2]) || 30);
const dir = join(import.meta.dirname, 'shots');
const manifest: { id: string; files: string[] }[] = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const cases = loadCases('tuning');

const attempts: Attempt[] = [];
let requests = 0;
const analyzer = createAnalyzer(key, {
  fetcher: (url, init) => { requests++; return fetch(url, init); },
  log: (a) => { attempts.push(a); console.log(`  ${a.model} ${a.outcome} ${(a.ms / 1000).toFixed(1)}s`); },
});
const image = (f: string): Image => ({ mediaType: f.endsWith('.png') ? 'image/png' : 'image/jpeg', data: readFileSync(join(dir, f)).toString('base64') });
const base: CheckInput = { chatText: '', about: {}, facts: {}, asks: [], funding: [], aiConsent: true, askAI: true };

const rows: { id: string; kind: string; ms: number; failed: string }[] = [];
for (let i = 0; i < wanted; i++) {
  const pictures = i % 2 === 0;
  const shot = manifest[(i * 7) % manifest.length];
  const chat = cases[(i * 5) % cases.length];
  const id = pictures ? shot.id : chat.id;
  console.log(`${i + 1}/${wanted} ${pictures ? 'screenshot' : 'text'} ${id}`);
  const input = pictures ? { ...base, images: shot.files.map(image), imageConsent: true, fromPictures: true } : { ...base, chatText: pasted(chat) };
  const started = Date.now();
  const r = await runCheck(input, analyzer);
  rows.push({ id, kind: pictures ? 'screenshot' : 'text', ms: Date.now() - started, failed: r.usedAI ? '' : (r.fallbackReason ?? 'AI did not run') });
  await new Promise((done) => setTimeout(done, 4500)); // stay under the free tier's per-minute limit
}
const failed = rows.filter((r) => r.failed);
const times = rows.map((r) => r.ms).sort((a, b) => a - b);
const outcomes = [...new Set(attempts.map((a) => `${a.model}: ${a.outcome}`))].map((o) => `| ${o} | ${attempts.filter((a) => `${a.model}: ${a.outcome}` === o).length} |`);
const report = `# AI reliability (real calls, fictional data)

Checks: ${rows.length} (${rows.filter((r) => r.kind === 'screenshot').length} screenshots, ${rows.filter((r) => r.kind === 'text').length} text). Real requests sent: ${requests}.
Checks that ended without an AI answer: ${failed.length} (${((100 * failed.length) / rows.length).toFixed(1)}%).${failed.map((f) => `\n- ${f.id} (${f.kind}): ${f.failed}`).join('')}
Time per check: middle ${(times[times.length >> 1] / 1000).toFixed(1)}s, slowest ${(times.at(-1)! / 1000).toFixed(1)}s.

| Model: outcome of each try | Count |
|---|---|
${outcomes.join('\n')}
`;
writeFileSync(join(import.meta.dirname, 'last-reliability.md'), report);
console.log(report);
