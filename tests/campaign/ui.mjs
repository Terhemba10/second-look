// Screen, reliability and accessibility checks in a real browser, on the built app:
//   npm run build && npm run campaign:ui     (needs npm run campaign:shots first)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, sleep } from './browser.mjs';

const root = join(import.meta.dirname, '../..');
const shots = join(import.meta.dirname, 'shots');
const out = join(shots, 'ui');
mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:8798';
const server = process.env.BASE ? null : spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: root, env: { ...process.env, PORT: '8798', TRUST_PROXY: '1', ...(process.env.REAL ? {} : { GEMINI_API_KEY: 'no-real-calls' }) }, stdio: 'ignore' });
for (let i = 0; i < 40; i++) { if (await fetch(`${BASE}/api/status`).then((r) => r.ok).catch(() => false)) break; await sleep(500); }

const results = [];
const started = Date.now();
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${((Date.now() - started) / 1000).toFixed(0)}s ${ok ? 'pass' : 'FAIL'} ${name}${ok ? '' : `: ${detail}`}`);
};
const axe = readFileSync(join(root, 'node_modules/axe-core/axe.min.js'), 'utf8');

const b = await open();
await b.send('Network.enable');
let visitor = 0;
let country = 'QA';
const headers = () => b.send('Network.setExtraHTTPHeaders', { headers: { 'x-real-ip': `10.99.${Date.now() % 200}.${++visitor}`, 'x-vercel-ip-country': country } });
const go = async (path, wait = '#content') => {
  await b.send('Page.navigate', { url: `${BASE}${path}` });
  await sleep(600);
  await b.run(`await until(()=>document.querySelector('${wait}'),20);await w(300)`);
};
const upload = async (files) => {
  const { root: doc } = await b.send('DOM.getDocument');
  const { nodeId } = await b.send('DOM.querySelector', { nodeId: doc.nodeId, selector: '#shots' });
  await b.send('DOM.setFileInputFiles', { nodeId, files });
  await sleep(500);
  await b.run(`await until(()=>!document.body.innerText.includes('Reading your screenshot'),90);await w(300)`);
};
// The guide adds its bubbles one by one, so wait for the button before tapping it.
const click = (label, seconds = 20) => b.run(`const f=()=>[...document.querySelectorAll('button,a')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(label)}));if(!await until(f,${seconds}))return false;f().click();await w(200);return true`);
const say = (text) => b.run(`const t=document.querySelector('.bar textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,${JSON.stringify(text)});t.dispatchEvent(new Event('input',{bubbles:true}));await w(100);document.querySelector('.bar .send').click();await w(500)`);
const text = () => b.run(`return document.querySelector('main').innerText`);
const result = () => b.run(`return await until(()=>document.querySelector('.result'),90)`);

async function look(name, width, theme) {
  await b.run(`document.documentElement.dataset.theme='${theme}';await w(400)`);
  const problems = await b.run(`
    const small=[...document.querySelectorAll('main *, .sidebar *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.offsetParent&&!e.closest('.sr-only,.toolbar')&&parseFloat(getComputedStyle(e).fontSize)<17.9).map(e=>e.tagName+':'+e.textContent.trim().slice(0,30));
    const buttons=[...document.querySelectorAll('main button, main a.btn, .composer button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<47.5).map(e=>e.textContent.trim()||e.getAttribute('aria-label'));
    return {scroll:document.documentElement.scrollWidth-innerWidth, small:small.slice(0,5), buttons:buttons.slice(0,5)}`);
  check(`${name} ${width} ${theme}: no sideways scroll`, problems.scroll <= 1, String(problems.scroll));
  check(`${name} ${width} ${theme}: text at least 18px`, !problems.small.length, problems.small.join(' | '));
  check(`${name} ${width} ${theme}: buttons at least 48px`, !problems.buttons.length, problems.buttons.join(' | '));
  await b.send('Runtime.evaluate', { expression: axe });
  const violations = await b.run(`document.querySelectorAll('.turn').forEach(e=>e.style.animation='none');await w(200);const r=await axe.run(document);return r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(', '))`);
  check(`${name} ${width} ${theme}: accessibility scan`, violations && !violations.length, (violations ?? ['did not run']).join(' | '));
  const { cssContentSize } = await b.send('Page.getLayoutMetrics');
  // Make the window as tall as the page, so bars fixed to the bottom are drawn once, at the end.
  await b.size(width, Math.ceil(cssContentSize.height), width < 600, 1);
  await sleep(300);
  writeFileSync(join(out, `${name}-${width}-${theme}.jpg`), await b.shot({ format: 'jpeg', quality: 80, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.ceil(cssContentSize.height), scale: 1 } }));
  await b.size(width, width < 600 ? 780 : 860, width < 600, 1);
}

// ---- screens, both widths and themes ----
const STOP = 'Sam: I am a soldier overseas and my bank card is frozen\nSam: Please buy two gift cards and send me the codes today\nMe: I am not sure\nSam: Keep this between us';
for (const [width, height] of [[360, 780], [1280, 860]]) {
  await b.size(width, height, width < 600, 1);
  for (const theme of ['light', 'dark']) {
    await headers();
    await go('/check', '.bar');
    await look('empty', width, theme);
    await upload([join(shots, 's07.jpg')].filter(Boolean));
    await look('screenshot-consent', width, theme);
    // Only the first pass asks the real AI, to keep within the free allowance.
    const real = !!process.env.REAL && width === 360 && theme === 'light';
    check(`consent button ${width} ${theme}`, await click(real ? 'Yes, let the AI' : 'No, use my device only'));
    // The step bubbles are on screen while the check runs.
    await b.run(`await w(50)`);
    await look('steps', width, theme);
    check(`a result appears ${width} ${theme}`, await result());
    await look('result-screenshot', width, theme);
  }
  await headers();
  await go('/check', '.bar');
  await say(STOP);
  await click('No, use your rules only');
  await result();
  await look('stop-result', width, 'light');
  await look('stop-result', width, 'dark');
  await headers();
  await go('/check', '.bar');
  await say('Sam: hi there, how are you\nMe: fine thanks');
  await click('No, use your rules only');
  await result();
  await look('partial-result', width, 'light');
  country = 'GB';
  await headers();
  await go('/check', '.bar');
  await upload([join(shots, 's10.jpg')]);
  await click('Check it on my device', 30);
  await result();
  check(`UK ${width}: says why the AI was not used`, (await text()).includes('not available in your country'));
  await look('ai-unavailable', width, 'light');
  country = 'QA';
  for (const path of ['/learn', '/help', '/settings', '/about', '/privacy']) { await go(path, 'h1'); await look(path.slice(1), width, 'light'); }
}

// ---- reliability ----
await b.size(360, 780, true, 1);
const { writeFileSync: write } = await import('node:fs');
const odd = (name, data) => { const f = join(out, name); write(f, data); return f; };
for (const [name, file] of [
  ['a text file', odd('note.txt', 'not a picture')],
  ['an empty file', odd('empty.jpg', '')],
  ['a broken HEIC', odd('photo.heic', Buffer.from('0000001866747970686569630000000068656963', 'hex'))],
  ['a damaged picture', odd('broken.png', Buffer.from('89504e470d0a1a0a0000', 'hex'))],
]) {
  await headers();
  await go('/check', '.bar');
  await upload([file]);
  const t = await text();
  check(`upload ${name}: calm message, no crash`, /couldn.t open|too large|take a new screenshot/i.test(t) && t.includes('Second Look'), t.slice(-160));
}
for (const [name, script] of [
  ['a tiny picture', `const c=document.createElement('canvas');c.width=c.height=2;`],
  ['a huge picture', `const c=document.createElement('canvas');c.width=5000;c.height=9000;c.getContext('2d').fillRect(0,0,200,200);`],
]) {
  await headers();
  await go('/check', '.bar');
  await b.run(`${script}const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'x.png',{type:'image/png'}));const i=document.querySelector('#shots');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}));await w(1000);await until(()=>!document.body.innerText.includes('Reading your screenshot'),90);await w(300)`);
  check(`upload ${name}: still usable`, await b.run(`return !!document.querySelector('.bar') && !!document.querySelector('.shots, [role=alert]')`));
}
await headers();
await go('/check', '.bar');
await upload([]);
check('empty upload does nothing', (await text()).includes('Send me a screenshot'));

await headers();
await go('/check', '.bar');
await say(STOP);
await b.run(`window.__n=0;const f=window.fetch;window.fetch=(u,o)=>{if(String(u).includes('/api/check'))window.__n++;return f(u,o)};const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.startsWith('No, use your rules'));btn.click();btn.click();btn.click();await w(1500)`);
check('a triple tap checks once', (await b.run(`return window.__n`)) === 1, String(await b.run(`return window.__n`)));
await result();
await click('Learn');
await go('/check', '.bar');

await headers();
await go('/check', '.bar');
await say(STOP);
await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await click('No, use your rules only');
await sleep(1500);
check('offline: calm message and a retry', /could not reach the server/.test(await text()) && /Try again/.test(await text()), (await text()).slice(-200));
await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await click('Try again');
check('offline: retry works', await result());

await go('/learn', 'h1');
await b.send('Page.navigate', { url: `${BASE}/check` });
await sleep(800);
await b.run(`setTimeout(()=>history.back(),50)`);
await sleep(1200);
check('back button: no blank screen', (await b.run(`return document.querySelector('main')?.innerText.length`)) > 100);

await headers();
await go('/check', '.bar');
await say(STOP);
await b.run(`const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.startsWith('No, use your rules'));sessionStorage.setItem('sl-running','1');`);
await go('/check', '.bar');
check('refresh in the middle: says so, no blank screen', (await text()).includes('reloaded before your last check finished'));

check('history is listed in the menu', (await b.run(`return document.querySelectorAll('.sidebar .history a').length`)) > 0);
await b.size(360, 780, true, 1);
await b.run(`document.querySelector('[aria-label="Open menu"]').click();await w(400)`);
writeFileSync(join(out, 'drawer-360-light.jpg'), await b.shot({ format: 'jpeg', quality: 80 }));
check('phone menu opens', await b.run(`return !!document.querySelector('dialog[open]')`));
// With the keyboard up the screen is short: the input bar must stay on screen.
await b.size(360, 420, true, 1);
await go('/check', '.bar');
check('input bar visible with a short screen (keyboard)', await b.run(`const r=document.querySelector('.bar').getBoundingClientRect();return r.bottom<=innerHeight+1&&r.top>=0`));

check('no page errors', !b.errors.length, b.errors.slice(0, 3).join(' | '));
b.close();
server?.kill();

const failed = results.filter((r) => !r.ok);
const report = `# Screen, reliability and accessibility results\n\n${results.length - failed.length}/${results.length} passed.\n\n${failed.map((f) => `- FAIL ${f.name}${f.detail ? `: ${f.detail}` : ''}`).join('\n') || 'No failures.'}\n`;
writeFileSync(join(import.meta.dirname, 'last-ui.md'), report);
console.log(report);
process.exit(0);
