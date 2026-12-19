// OPTION ONLY, not shipped: could a tiny classifier running in the browser close the gap?
// Trains on the older sets, scores the third set once. No downloads and no network beyond this computer.
//   npx tsx tests/campaign/classifier.ts
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { runCheck } from '../../server/check';
// @ts-expect-error a plain script with no types
import { open, sleep } from './browser.mjs';
import { loadCases, pasted, type Case } from './cases';

const BUCKETS = 4096;
// Kept as plain functions of their arguments so the same source can run inside the browser.
function features(text: string, buckets: number) {
  const words = text.toLowerCase().replace(/\d+/g, '0').match(/[\p{L}0£$€]+/gu) ?? [];
  const grams = [...words, ...words.slice(1).map((w, i) => `${words[i]}_${w}`)];
  const found = new Set<number>();
  for (const g of grams) {
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    found.add((h >>> 0) % buckets);
  }
  return [...found];
}
interface Model { bias: number; weights: number[]; threshold: number }
function score(m: Model, f: number[]) {
  const x = 1 / Math.sqrt(f.length || 1);
  return 1 / (1 + Math.exp(-(m.bias + f.reduce((s, i) => s + m.weights[i] * x, 0))));
}

const theirs = (c: Case) => c.lines.filter((l) => l.from === 'them').map((l) => l.text).join('\n');
const train = [...loadCases('tuning'), ...loadCases('holdout'), ...loadCases('fresh')];
const test = loadCases('third');

function fit(cases: Case[]): Model {
  const data = cases.map((c) => ({ f: features(theirs(c), BUCKETS), y: c.expect === 'ok' ? 0 : 1 }));
  const m: Model = { bias: 0, weights: new Array(BUCKETS).fill(0), threshold: 0.5 };
  for (let epoch = 0; epoch < 300; epoch++) {
    for (const { f, y } of data) {
      const step = 0.3 * (y - score(m, f));
      const x = 1 / Math.sqrt(f.length || 1);
      m.bias += step * 0.1;
      for (const i of f) m.weights[i] += step * x - 0.0005 * m.weights[i];
    }
  }
  return m;
}

// The threshold comes from the training chats only (5-fold): at most 5% of ordinary ones flagged.
const held: { s: number; y: number }[] = [];
for (let k = 0; k < 5; k++) {
  const m = fit(train.filter((_, i) => i % 5 !== k));
  for (const [i, c] of train.entries()) if (i % 5 === k) held.push({ s: score(m, features(theirs(c), BUCKETS)), y: c.expect === 'ok' ? 0 : 1 });
}
const ordinary = held.filter((h) => !h.y).map((h) => h.s).sort((a, b) => a - b);
const model = fit(train);
model.threshold = ordinary[Math.floor(ordinary.length * 0.95)] + 1e-6;
model.weights = model.weights.map((w) => Math.round(w * 1000) / 1000);
const cv = held.filter((h) => h.y && h.s >= model.threshold).length / held.filter((h) => h.y).length;

// Accuracy on the third set, alone and on top of the rules.
const rows: { scam: boolean; rules: boolean; clf: boolean; both: boolean; id: string }[] = [];
for (const c of test) {
  const r = await runCheck({ chatText: pasted(c), about: { howMet: c.howMet }, facts: { metInPerson: c.met }, asks: [], funding: [] }, null);
  const shown = r.level === 'partial' ? r.soFar : r.level;
  const rules = shown === 'stop' || shown === 'caution';
  // Someone met in person is left to the rules.
  const clf = c.met !== 'yes' && score(model, features(theirs(c), BUCKETS)) >= model.threshold;
  rows.push({ scam: c.expect !== 'ok', rules, clf, both: rules || clf, id: c.id });
}
const n = (scam: boolean) => rows.filter((r) => r.scam === scam).length;
const hits = (scam: boolean, k: 'rules' | 'clf' | 'both') => rows.filter((r) => r.scam === scam && r[k]).length;
const line = (label: string, k: 'rules' | 'clf' | 'both') => `| ${label} | ${hits(true, k)}/${n(true)} (${((100 * hits(true, k)) / n(true)).toFixed(1)}%) | ${hits(false, k)}/${n(false)} |`;

// Size, then load and speed on a throttled low-end phone profile.
const json = JSON.stringify(model);
const zipped = gzipSync(json).length;
const chats = test.map(theirs);
const server = createServer((req, res) => {
  if (req.url === '/model.json') { res.writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip', 'cache-control': 'no-store' }); res.end(gzipSync(json)); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><title>clf</title>');
}).listen(8797);
const b = await open();
await b.send('Page.navigate', { url: 'http://localhost:8797/' });
await sleep(1000);
await b.send('Network.enable');
await b.send('Network.setCacheDisabled', { cacheDisabled: true });
await b.send('Emulation.setCPUThrottlingRate', { rate: 6 });
await b.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 50_000, uploadThroughput: 25_000 });
const speed = await b.run(`
  const __name=(f)=>f;
  ${features.toString()}
  ${score.toString()}
  const t0=performance.now();
  const m=await (await fetch('/model.json')).json();
  const t1=performance.now();
  const chats=${JSON.stringify(chats)};
  const times=chats.map((c)=>{const s=performance.now();score(m,features(c,${BUCKETS}));return performance.now()-s}).sort((a,b)=>a-b);
  return {load:t1-t0,median:times[times.length>>1],slowest:times[times.length-1]};
`);
b.close();
server.close();

const report = `# Classifier option (NOT shipped)

Logistic regression on hashed words and word pairs, ${BUCKETS} weights. Trained on ${train.length} older fictional chats
(tuning and both earlier hold-outs), scored once on the third set. Threshold set on the training chats only.

| Third set | Scams flagged | Ordinary chats flagged |
|---|---|---|
${line('Rules alone', 'rules')}
${line('Classifier alone', 'clf')}
${line('Rules or classifier', 'both')}

- Cross-validation on the training chats: ${(100 * cv).toFixed(1)}% of scams at about 5% of ordinary chats flagged.
- Model size: ${(json.length / 1024).toFixed(1)} KB, ${(zipped / 1024).toFixed(1)} KB gzipped. No library needed.
- Low-end phone profile (processor 6x slower, 400 kbit/s, 300 ms delay, nothing cached): load ${Math.round(speed.load)} ms;
  one chat takes ${speed.median.toFixed(1)} ms (middle), ${speed.slowest.toFixed(1)} ms (slowest).
- Measured in a desktop browser with throttling, not on a real phone.
- All chats, training and test, were written by the same author. Real chats will differ more, so expect worse.
`;
writeFileSync(join(import.meta.dirname, 'last-classifier.md'), report);
console.log(report);
process.exit(0);
