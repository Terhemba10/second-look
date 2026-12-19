// The screens to review, at 360 and 1280, plus measured checks that the input bar covers nothing.
//   npm run build && node tests/campaign/screens.mjs      (uses up to 2 real AI checks)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, sleep } from './browser.mjs';

const root = join(import.meta.dirname, '../..');
const out = join(import.meta.dirname, 'shots', 'screens');
mkdirSync(out, { recursive: true });
const BASE = 'http://localhost:8797';
// NOAI=1 makes no real AI calls: the "after tapping" result is then left as it was.
const NOAI = !!process.env.NOAI;
const server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: root, env: { ...process.env, PORT: '8797', TRUST_PROXY: '1', ...(NOAI ? { GEMINI_API_KEY: 'no-real-calls' } : {}) }, stdio: 'ignore' });
for (let i = 0; i < 40; i++) { if (await fetch(`${BASE}/api/status`).then((r) => r.ok).catch(() => false)) break; await sleep(500); }

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const b = await open();
await b.send('Network.enable');
let visitor = 0;
const from = (country) => b.send('Network.setExtraHTTPHeaders', { headers: { 'x-real-ip': `10.77.${Date.now() % 200}.${++visitor}`, 'x-vercel-ip-country': country } });
const fresh = async (country) => {
  await from(country);
  await b.send('Page.navigate', { url: `${BASE}/check` });
  await sleep(900);
  await b.run(`sessionStorage.clear();await until(()=>document.querySelector('.bar'),20);await w(300)`);
};
const click = (label, s = 25) => b.run(`const f=()=>[...document.querySelectorAll('button,summary')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(label)}));if(!await until(f,${s}))return false;f().click();await w(300);return true`);
const say = (text) => b.run(`const t=document.querySelector('.bar textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,${JSON.stringify(text)});t.dispatchEvent(new Event('input',{bubbles:true}));await w(100);document.querySelector('.bar .send').click();await w(500)`);
const result = () => b.run(`return await until(()=>document.querySelector('.result'),90)`);
const text = () => b.run(`return document.querySelector('main').innerText`);
const snap = async (name, selector) => {
  await b.run(`document.querySelectorAll('.turn').forEach(e=>e.style.animation='none');${selector ? `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'start'});window.scrollBy(0,-70);` : ''}await w(500)`);
  writeFileSync(join(out, `${name}.png`), await b.shot({ format: 'png' }));
};
/** At the very end of the page, the last button must sit above the input bar. */
const uncovered = () => b.run(`window.scrollTo(0,document.documentElement.scrollHeight);await w(400);
  const bar=document.querySelector('.composer').getBoundingClientRect();
  const els=[...document.querySelectorAll('.thread button,.thread a,.thread p')].filter(e=>e.checkVisibility());
  const last=Math.max(...els.map(e=>e.getBoundingClientRect().bottom));
  return Math.round(bar.top-last)`);
const tabbed = () => b.run(`const els=[...document.querySelectorAll('.thread button,.thread a[href],.thread summary')].filter(e=>e.checkVisibility());const hidden=[];for(const e of els){window.scrollTo(0,0);e.focus();await w(20);if(e.getBoundingClientRect().bottom>document.querySelector('.composer').getBoundingClientRect().top+1)hidden.push(e.tagName+' '+e.textContent.trim().slice(0,30))}return hidden`);

const PIVOT = 'Sam: how was your walk today? the garden sounds lovely\nMe: lovely thanks\nSam: I did a bit of gold trading this morning while the coffee brewed\nSam: its easy once you know, i could show you, just start with a small amount';
const RECOVERY = 'Sam: our team has recovered funds for many victims of that trading site\nSam: there is a small registration fee of £250 to open your file';
const ORDINARY = 'Sam: are we still walking the dogs on Sunday morning?\nMe: yes, ten at the park gate\nSam: lovely, I will bring the flask and the old blanket';
const MONEY = 'Sam: the car repair was so much money, I nearly cried at the garage\nMe: oh no\nSam: still, it runs now, see you on Sunday for lunch';

for (const [width, height] of [[360, 780], [1280, 860]]) {
  await b.size(width, height, width < 600, 1);
  const rules = async (name, chat, country = 'GB') => {
    await fresh(country);
    await say(chat);
    if (country !== 'GB') await click('No, use your rules only');
    check(`${name} ${width}: a result appears`, await result());
    await sleep(600);
    await snap(`${name}-${width}`, '.result');
    return text();
  };
  let t = await rules('1-slow-pivot-uk', PIVOT);
  check(`pivot ${width}: Stop from rules, UK`, /Please stop/.test(t) && /gold trading/.test(t) && /not available in your country/.test(t));
  t = await rules('2-recovery-fee', RECOVERY);
  check(`recovery ${width}: Stop`, /Please stop/.test(t));
  t = await rules('3-ordinary-low', ORDINARY);
  check(`ordinary ${width}: Low concern`, /Low concern/.test(t));
  t = await rules('4-money-ai-unavailable', MONEY);
  check(`money ${width}: Partial check with reason`, /Partial check/.test(t) && /mentions money/.test(t) && /not available in your country/.test(t));
  check(`version line on the chat screen ${width}`, /v\d+\.\d+\.\d+ \(/.test(t));

  await fresh('QA');
  await say(MONEY);
  await click('No, use your rules only');
  await result();
  await sleep(600);
  await snap(`5a-ai-button-${width}`, '[aria-label="AI second look"]');
  check(`ai button ${width}`, await click('Ask the AI for a second look'));
  await snap(`5b-ai-consent-${width}`, '[aria-label="AI second look"]');
  if (!NOAI) {
  check(`consent ${width}`, await click('Yes, send it'));
  const updated = await b.run(`return await until(()=>!document.querySelector('[aria-label="AI second look"]')||document.querySelector('[aria-label="AI second look"] [role=alert]'),60)`);
  await sleep(600);
  await snap(`5c-ai-result-${width}`, '.result');
  check(`ai updates the result in place ${width}`, updated && !/Partial check/.test(await text()), (await text()).slice(0, 80));
  }

  check(`add details ${width}`, await click('Add details'));
  await b.run(`const put=(id,v)=>{const e=document.getElementById(id);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}))};put('name','Alex Morgan');put('username','alex_morgan77');put('location','Leeds');put('job','army medic');put('howMet','dating app');put('askedFor','money for a flight');await w(200)`);
  await click('Check again with these details');
  await b.run(`await w(500);await until(()=>!document.body.innerText.includes('Checking…'),60);await w(800)`);
  await snap(`6-what-you-told-me-${width}`, '[aria-labelledby="about-them"]');
  t = await text();
  check(`card ${width}`, /What I cannot check/.test(t) && /Alex Morgan/.test(t) && /From the answers you gave/i.test(t));

  const gap = await uncovered();
  check(`bar covers nothing at the end ${width}`, gap >= 0, `${gap}px spare`);
  await snap(`7-bar-${width}`);
  const hidden = await tabbed();
  check(`nothing tabbed to is under the bar ${width}`, hidden.length === 0, hidden.join(' | '));
  if (width === 360) {
    await b.size(360, 420, true, 1);
    await sleep(400);
    const short = await uncovered();
    check('bar covers nothing with the keyboard open (short window)', short >= 0, `${short}px spare`);
    await snap('7-bar-keyboard-360');
  }
}
check('no page errors', !b.errors.length, b.errors.slice(0, 3).join(' | '));
console.log(`${failed} failed`);
b.close();
server.kill();
process.exit(0);
