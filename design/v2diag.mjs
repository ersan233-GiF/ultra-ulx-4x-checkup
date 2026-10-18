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
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (e) => (await send('Runtime.evaluate', { returnByValue: true, expression: e })).result.result.value;
await send('Page.enable'); await send('Runtime.enable');

for (const [w, h] of [[1440, 810], [960, 540], [1920, 1080]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'v2/index.html').replace(/\\/g, '/') + '?role=superadmin&_t=' + Date.now() });
  await sleep(1300);
  const r = await ev('JSON.stringify({' +
    'themeBtns: document.querySelectorAll("#themeSwitch button").length,' +
    'themes: ULX.theme.list(),' +
    'scale: +ULX.scale().toFixed(3), scaleText: +ULX.scaleText().toFixed(3),' +
    'bodyFont: getComputedStyle(document.body).fontSize,' +
    'navFont: getComputedStyle(document.querySelector(".nav-item")).fontSize,' +
    'navH: getComputedStyle(document.querySelector(".nav-item")).height,' +
    'sidebarW: getComputedStyle(document.getElementById("sidebar")).width,' +
    'navCount: document.querySelectorAll(".nav-item").length' +
  '})');
  console.log(w + 'x' + h + ': ' + r);
}
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
