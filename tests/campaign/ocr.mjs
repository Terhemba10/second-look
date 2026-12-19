// Reads every drawn screenshot with the app's own on-device reader, through the real screen.
// Starts the built app itself (run `npm run build` first), then stops it. Set BASE to use a running one.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, sleep } from './browser.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8799';
const server = process.env.BASE ? null : spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: join(import.meta.dirname, '../..'), env: { ...process.env, PORT: '8799' }, stdio: 'ignore' });
for (let i = 0; i < 40; i++) { if (await fetch(`${BASE}/api/status`).then((r) => r.ok).catch(() => false)) break; await sleep(500); }
const dir = join(import.meta.dirname, 'shots');
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));

let browser;
const stalls = [];
async function fresh() {
  browser?.close();
  browser = await open();
  await browser.size(390, 800);
  await browser.send('Network.enable');
}
await fresh();
/** A headless browser can stop answering; give it 45 seconds, then use a new one and try once more. */
async function steady(id, files, limit = 45_000) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let timer;
    const r = await Promise.race([read(files), new Promise((done) => { timer = setTimeout(done, limit, null); })]);
    clearTimeout(timer);
    if (r) return r;
    stalls.push(id);
    console.log(`${id}: no answer from the browser after ${limit / 1000}s, starting a new one`);
    await fresh();
  }
  return { text: '', ms: limit };
}

let throttled = false;
async function throttle() {
  await browser.send('Network.setCacheDisabled', { cacheDisabled: true });
  await browser.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await browser.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 94_000 });
}
async function read(files) {
  await browser.send('Page.navigate', { url: `${BASE}/check` });
  await sleep(700);
  await browser.run(`await until(()=>document.querySelector('#shots'))`);
  const { root } = await browser.send('DOM.getDocument');
  const { nodeId } = await browser.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#shots' });
  const started = Date.now();
  if (throttled) await throttle();
  await browser.send('DOM.setFileInputFiles', { nodeId, files: files.map((f) => join(dir, f)) });
  const text = await browser.run(`await until(()=>document.querySelector('.shots') && !document.body.innerText.includes('Reading your screenshot'), 110);await w(150);return document.querySelector('#read')?.value ?? ''`);
  return { text: text ?? '', ms: Date.now() - started };
}

const results = [];
// SLOW_ONLY=1 re-measures the slow phone without reading everything again.
const previous = process.env.SLOW_ONLY ? JSON.parse(readFileSync(join(dir, 'ocr.json'), 'utf8')) : null;
if (previous) results.push(...previous.results);
for (const [i, m] of (previous ? [] : manifest.entries())) {
  const r = { id: m.id, ...(await steady(m.id, m.files)) };
  results.push(r);
  // One line per picture, so a slow or stuck one can be seen at once.
  console.log(`${i + 1}/${manifest.length} ${m.id} ${m.variant} ${(r.ms / 1000).toFixed(1)}s ${r.text.length} characters`);
}

// Speed on a slow phone: 4 times slower processor and a slow 4G connection, nothing cached.
throttled = true;
const slow = [];
for (const id of ['s07', 's10', 'long1']) {
  const r = await steady(id, manifest.find((m) => m.id === id).files, 100_000);
  slow.push({ id, ms: r.ms, characters: r.text.length });
}

writeFileSync(join(dir, 'ocr.json'), JSON.stringify({ results, slow, stalls: previous ? previous.stalls : stalls, errors: browser.errors }, null, 1));
console.log('slow phone', JSON.stringify(slow), 'page errors', browser.errors.length);
browser.close();
server?.kill();
process.exit(0);
