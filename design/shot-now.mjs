import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errs.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text || '').split('\n').slice(0,3).join(' | ')); };
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
const base = 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/');

for (const [name, url] of [['now-superadmin', base + '?role=superadmin'], ['now-user', base + '?role=user'], ['now-original', 'file:///' + path.join(DIR, 'app-original/index.html').replace(/\\/g, '/')]]) {
  await send('Page.navigate', { url });
  await sleep(2400);
  const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(DIR, 'shots', name + '.png'), Buffer.from(s.result.data, 'base64'));
  const info = await send('Runtime.evaluate', { returnByValue: true, expression:
    'JSON.stringify({btns:[].map.call(document.querySelectorAll(".sidebar-btn"),function(b){return b.textContent}),' +
    'listTop:document.getElementById("ulx-btn-list").style.top,' +
    'listH:document.getElementById("ulx-btn-list").offsetHeight,' +
    'sidebarH:document.getElementById("ulx-sidebar").offsetHeight,' +
    'scrollH:document.documentElement.scrollHeight})' });
  console.log(name + ': ' + info.result.result.value);
}
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
