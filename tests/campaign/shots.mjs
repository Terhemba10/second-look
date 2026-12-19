// Draws the fictional chats as screenshots: npm run campaign:shots
// Output (not committed): tests/campaign/shots/*.jpg|png and manifest.json
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { open, sleep } from './browser.mjs';

const here = import.meta.dirname;
const out = join(here, 'shots');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Same format as cases.ts reads.
const load = (set) => {
  const cases = [];
  for (const raw of readFileSync(join(here, `${set}.txt`), 'utf8').split(/\r?\n/)) {
    if (raw.startsWith('==')) { const [id, category, , expect] = raw.slice(2).split('|').map((s) => s.trim()); cases.push({ id, set, category, expect, lines: [] }); continue; }
    const m = /^([TM]): (?:\[([^\]]+)\] )?(.*)$/.exec(raw);
    if (m && cases.length) cases.at(-1).lines.push({ from: m[1] === 'T' ? 'them' : 'me', time: m[2], text: m[3] });
  }
  return cases;
};
const cases = [...load('tuning'), ...load('holdout')];

const APPS = {
  'whatsapp-light': { bg: '#efe7de', head: '#008069', headInk: '#fff', them: '#fff', me: '#d9fdd3', ink: '#111b21' },
  'whatsapp-dark': { bg: '#0b141a', head: '#202c33', headInk: '#e9edef', them: '#202c33', me: '#005c4b', ink: '#e9edef' },
  messenger: { bg: '#fff', head: '#fff', headInk: '#050505', them: '#f0f0f0', me: '#0084ff', meInk: '#fff', ink: '#050505', round: 18 },
  instagram: { bg: '#fff', head: '#fff', headInk: '#000', them: '#efefef', me: '#3797f0', meInk: '#fff', ink: '#000', round: 22 },
  telegram: { bg: '#b5d0a8', head: '#517da2', headInk: '#fff', them: '#fff', me: '#effdde', ink: '#000' },
  imessage: { bg: '#fff', head: '#f6f6f6', headInk: '#000', them: '#e9e9eb', me: '#0a84ff', meInk: '#fff', ink: '#000', round: 18 },
  sms: { bg: '#121212', head: '#1f1f1f', headInk: '#e3e3e3', them: '#2d2f31', me: '#0b57d0', meInk: '#fff', ink: '#e3e3e3', round: 16 },
};
const NAMES = Object.keys(APPS);
const WIDTHS = [360, 390, 412];
const VARIANTS = ['plain', 'compressed', 'plain', 'cropped', 'keyboard', 'plain', 'blurry', 'lowlight', 'plain', 'blackbox'];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const page = (app, lines, variant) => {
  const a = APPS[app];
  const bubbles = lines.map((l, i) => {
    const me = l.from === 'me';
    const time = l.time && /\d:\d/.test(l.time) ? l.time : `${14 + Math.floor(i / 20)}:${String((i * 3 + 7) % 60).padStart(2, '0')}`;
    return `<div style="display:flex;justify-content:${me ? 'flex-end' : 'flex-start'};margin:6px 10px"><div style="max-width:76%;background:${me ? a.me : a.them};color:${me ? a.meInk ?? a.ink : a.ink};border-radius:${a.round ?? 10}px;padding:8px 12px;font-size:16px;line-height:1.35">${esc(l.text)} <span style="font-size:11px;opacity:.6;white-space:nowrap">${time}</span></div></div>`;
  }).join('');
  const keyboard = variant === 'keyboard'
    ? `<div style="background:#d1d4db;padding:6px 3px;color:#000">${['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((r) => `<div style="display:flex;justify-content:center;gap:4px;margin:5px 0">${[...r].map((k) => `<span style="background:#fff;border-radius:5px;width:30px;height:38px;display:grid;place-items:center;font-size:18px">${k}</span>`).join('')}</div>`).join('')}</div>` : '';
  const header = variant === 'cropped' ? '' : `<div style="background:${a.head};color:${a.headInk};padding:4px 14px;font-size:12px;display:flex;justify-content:space-between"><span>9:41</span><span>5G  78%</span></div>
<div style="background:${a.head};color:${a.headInk};padding:12px 14px;font-weight:600;font-size:17px;border-bottom:1px solid #0002">‹  ${variant === 'blackbox' ? '<span style="display:inline-block;background:#000;width:110px;height:18px;vertical-align:middle"></span>' : 'Sam'}</div>`;
  const filter = variant === 'blurry' ? 'filter:blur(0.8px);' : variant === 'lowlight' ? 'filter:brightness(0.55) contrast(0.8);' : '';
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;font-family:Segoe UI,Arial,sans-serif;${filter}"><div id="s" style="background:${a.bg};min-height:100vh;display:flex;flex-direction:column">${header}<div style="flex:1;padding:8px 0">${bubbles}</div>${keyboard}</div>`;
};

const browser = await open();
const manifest = [];
async function draw(name, app, lines, variant, width) {
  await browser.size(width, 640);
  const html = join(out, 'page.html');
  writeFileSync(html, page(app, lines, variant));
  await browser.send('Page.navigate', { url: `file:///${html.replaceAll('\\', '/')}` });
  await sleep(250);
  const { cssContentSize } = await browser.send('Page.getLayoutMetrics');
  const file = `${name}.${variant === 'plain' ? 'png' : 'jpg'}`;
  writeFileSync(join(out, file), await browser.shot({
    format: variant === 'plain' ? 'png' : 'jpeg', ...(variant === 'plain' ? {} : { quality: variant === 'compressed' ? 30 : 80 }),
    captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.max(640, Math.ceil(cssContentSize.height)), scale: 1 },
  }));
  return file;
}

for (const [i, c] of cases.entries()) {
  const app = NAMES[i % NAMES.length];
  const variant = VARIANTS[i % VARIANTS.length];
  const file = await draw(c.id, app, c.lines, variant, WIDTHS[i % WIDTHS.length]);
  manifest.push({ id: c.id, set: c.set, category: c.category, expect: c.expect, app, variant, files: [file], lines: c.lines });
}
// Long chats across three screenshots.
for (const [n, ids] of [['long1', ['s33', 's07', 's13']], ['long2', ['g01', 'g04', 'g14']], ['long3', ['s34', 's01', 's18']]]) {
  const parts = ids.map((id) => cases.find((c) => c.id === id));
  const files = [];
  for (const [k, p] of parts.entries()) files.push(await draw(`${n}-${k + 1}`, 'whatsapp-light', p.lines, 'plain', 390));
  manifest.push({ id: n, set: 'tuning', category: 'long-3-screens', expect: n === 'long2' ? 'ok' : 'stop', app: 'whatsapp-light', variant: 'plain', files, lines: parts.flatMap((p) => p.lines) });
}
rmSync(join(out, 'page.html'), { force: true });
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`${manifest.reduce((n, m) => n + m.files.length, 0)} screenshots for ${manifest.length} chats`);
browser.close();
