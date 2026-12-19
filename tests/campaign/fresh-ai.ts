// What the AI adds on the unseen set: the scams the rules missed, and some ordinary chats to catch
// false alarms. Real Gemini calls, fictional data.   npx tsx tests/campaign/fresh-ai.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createAnalyzer } from '../../server/ai';
import { runCheck } from '../../server/check';
import type { CheckInput } from '../../shared/types';
import { loadCases, pasted } from './cases';

process.loadEnvFile(join(import.meta.dirname, '../../.env'));
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('GEMINI_API_KEY is not set');
let requests = 0;
const analyzer = createAnalyzer(key, { fetcher: (url, init) => { requests++; return fetch(url, init); }, log: () => {} });
const input = (chatText: string): CheckInput => ({ chatText, about: {}, facts: {}, asks: [], funding: [] });
const shown = (r: Awaited<ReturnType<typeof runCheck>>) => (r.level === 'partial' && r.soFar && r.soFar !== 'low' ? r.soFar : r.level);
const warned = (level: string) => level === 'stop' || level === 'caution';

const cases = loadCases('fresh');
const scams = cases.filter((c) => c.expect !== 'ok');
const missed: typeof cases = [];
for (const c of scams) if (!warned(shown(await runCheck(input(pasted(c)), null)))) missed.push(c);
const ordinary = cases.filter((c) => c.expect === 'ok').slice(0, 30 - 22);

const rows: { id: string; expect: string; level: string; ai: boolean }[] = [];
for (const c of [...missed, ...ordinary]) {
  const r = await runCheck({ ...input(pasted(c)), aiConsent: true, askAI: true }, analyzer);
  rows.push({ id: c.id, expect: c.expect, level: shown(r), ai: r.usedAI });
  await new Promise((done) => setTimeout(done, 4500));
}
const scamRows = rows.filter((r) => r.expect !== 'ok');
const okRows = rows.filter((r) => r.expect === 'ok');
const caught = scamRows.filter((r) => warned(r.level)).length;
const report = `# Unseen set with the AI (real calls, fictional data)

Real requests sent: ${requests}. Checks the AI did not answer: ${rows.filter((r) => !r.ai).length}.
The rules alone warned on ${scams.length - missed.length} of ${scams.length} scams. The AI then warned on ${caught} of the other ${missed.length}.
Scams shown Stop or Caution with the AI: ${scams.length - missed.length + caught}/${scams.length} (${((100 * (scams.length - missed.length + caught)) / scams.length).toFixed(1)}%).
Ordinary chats sampled: ${okRows.length}. Given Stop: ${okRows.filter((r) => r.level === 'stop').length}. Given Caution: ${okRows.filter((r) => r.level === 'caution').length}. Low concern: ${okRows.filter((r) => r.level === 'low').length}.

| Chat | Wanted | Shown |
|---|---|---|
${rows.map((r) => `| ${r.id} | ${r.expect} | ${r.level}${r.ai ? '' : ' (no AI answer)'} |`).join('\n')}
`;
writeFileSync(join(import.meta.dirname, 'last-fresh-ai.md'), report);
console.log(report);
