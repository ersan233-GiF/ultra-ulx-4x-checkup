import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errs.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text || '').split('\n').slice(0,2).join(' | '));
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') });
await sleep(1800);
const q = await send('Runtime.evaluate', { returnByValue: true, expression: 'JSON.stringify({' +
  'btnListFound: !!document.getElementById("ulx-btn-list"),' +
  'btnCount: document.querySelectorAll(".sidebar-btn").length,' +
  'pageFound: !!document.getElementById("ulx-page"),' +
  'pageChildren: document.getElementById("ulx-page") ? document.getElementById("ulx-page").childElementCount : -1,' +
  'rows: document.querySelectorAll(".ulx-row").length,' +
  'toolbar: document.querySelectorAll(".ulx-toolbar").length,' +
  'animRun: document.documentElement.className,' +
  'modulesLen: (typeof ULX_CONFIG !== "undefined" && ULX_CONFIG.modules) ? ULX_CONFIG.modules.length : -1' +
'})' });
console.log('DIAG:', q.result.result.value);
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
