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
  if (m.method === 'Runtime.exceptionThrown') errs.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || '').split('\n')[0]); };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });

for (const role of ['none', 'user', 'admin', 'superadmin']) {
  const url = 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') + (role === 'none' ? '' : '?role=' + role);
  await send('Page.navigate', { url });
  await sleep(1400);
  const q = await send('Runtime.evaluate', { returnByValue: true, expression:
    'JSON.stringify({role:"' + role + '",n:document.querySelectorAll(".sidebar-btn").length,' +
    'labels:[].map.call(document.querySelectorAll(".sidebar-btn"),function(b){return b.textContent})})' });
  console.log(q.result.result.value);
}
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
