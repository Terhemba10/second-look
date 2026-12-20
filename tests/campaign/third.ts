// The third set, with the intake answers filled in as a real user would. Rules only; no network.
//   npx tsx tests/campaign/third.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runCheck } from '../../server/check';
import type { CheckInput } from '../../shared/types';
import { loadCases, pasted, type Case } from './cases';

const PLATFORMS = ['Facebook', 'Instagram', 'WhatsApp', 'Telegram', 'Dating app', 'X', 'Text message', 'Email'];
const rows: { c: Case; level: string; shown: string }[] = [];
for (const c of loadCases('third')) {
  const platform = PLATFORMS.includes(c.howMet ?? '') ? (c.howMet as CheckInput['platform']) : undefined;
  const r = await runCheck({ chatText: pasted(c), platform, about: { howMet: c.howMet }, facts: { metInPerson: c.met }, asks: [], funding: [] }, null);
  const shown = r.level === 'partial' && r.soFar && r.soFar !== 'low' ? r.soFar : r.level;
  rows.push({ c, level: r.level, shown });
}
const scams = rows.filter((r) => r.c.expect !== 'ok');
const ok = rows.filter((r) => r.c.expect === 'ok');
const flagged = scams.filter((r) => r.shown === 'stop' || r.shown === 'caution');
const count = (list: typeof rows, level: string) => list.filter((r) => r.shown === level).length;
const report = `# Set 4 (third.txt): rules only, intake answers filled in

Set 4: written after the met-online rule (commit 206fa36), by the rules' own author, so not independent. The rules were adjusted once after its first run, so it is no longer unseen.
The first run showed 3 of these scams as Low concern; the Low concern cap was then widened (cash apps, "3k", reading something back).
That changes only Low into Partial check. No detection rule was changed, so the flagged count is the same as the first run.

- Scams shown Stop or Caution: ${flagged.length}/${scams.length} (${((100 * flagged.length) / scams.length).toFixed(1)}%), target 95%
- Of which Stop: ${count(scams, 'stop')}. Caution: ${count(scams, 'caution')}
- Scams shown Low concern: ${count(scams, 'low')}
- Ordinary chats given Stop: ${count(ok, 'stop')}/${ok.length}. Caution: ${count(ok, 'caution')}. Low: ${count(ok, 'low')}. Partial check or not checked: ${count(ok, 'partial') + count(ok, 'unchecked')}

## Missed scams
${scams.filter((r) => !flagged.includes(r)).map((r) => `- ${r.c.id} (${r.c.category}): ${r.level}`).join('\n') || '- none'}

## False alarms
${ok.filter((r) => r.shown === 'stop' || r.shown === 'caution').map((r) => `- ${r.c.id} (${r.c.category}): ${r.shown}`).join('\n') || '- none'}

## Ordinary chats not shown Low concern
${ok.filter((r) => r.shown === 'partial' || r.shown === 'unchecked').map((r) => `- ${r.c.id} (${r.c.category}): ${r.level}`).join('\n') || '- none'}
`;
writeFileSync(join(import.meta.dirname, 'last-third.md'), report);
console.log(report);
