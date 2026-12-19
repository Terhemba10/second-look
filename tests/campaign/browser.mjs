// A very small headless-browser driver (Chrome DevTools Protocol). Set BROWSER to use another browser.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PATH = process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function open() {
  const port = 9300 + Math.floor(Math.random() * 600);
  const child = spawn(PATH, ['--headless=new', '--disable-gpu', '--disable-extensions', '--disable-component-extensions-with-background-pages', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'sl-'))}`, 'about:blank']);
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(400);
    target = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    waiting.get(m.id)?.(m.result);
  };
  const send = (method, params = {}) => new Promise((r) => {
    const id = ++n;
    const timer = setTimeout(() => r({ timedOut: true }), 120_000);
    waiting.set(id, (v) => { clearTimeout(timer); waiting.delete(id); r(v); });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async (body) => {
    const r = await send('Runtime.evaluate', { expression: `(async()=>{const w=(ms)=>new Promise(r=>setTimeout(r,ms));const until=async(f,s=90)=>{for(let i=0;i<s*4;i++){if(f())return true;await w(250)}return false};${body}})()`, awaitPromise: true, returnByValue: true });
    return r?.result?.value;
  };
  await send('Runtime.enable');
  const size = (width, height, mobile = true, scale = 2) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  const shot = async (params = {}) => Buffer.from((await send('Page.captureScreenshot', params)).data, 'base64');
  return { send, run, size, shot, errors, close: () => { ws.close(); child.kill(); } };
}
