import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (e) => (await send('Runtime.evaluate', { returnByValue: true, expression: e })).result.result.value;
const shot = async (n) => { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(DIR, 'shots', n), Buffer.from(s.result.data, 'base64')); };

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });

const probe = 'JSON.stringify({' +
  'rootClass: document.documentElement.className,' +
  'hdrVis: getComputedStyle(document.getElementById("ulx-mainpanelhdr")).visibility,' +
  'usrVis: getComputedStyle(document.getElementById("ulx-userpanel")).visibility,' +
  'topbar: getComputedStyle(document.getElementById("ulx-topbar")).transform,' +
  'hdrT: getComputedStyle(document.getElementById("ulx-mainpanelhdr")).transform,' +
  'btn0: getComputedStyle(document.querySelector(".sidebar-btn")).transform})';

for (const [tag, page] of [['orig', 'app-original/index.html'], ['mine', 'app/index.html']]) {
  await send('Page.navigate', { url: 'file:///' + path.join(DIR, page).replace(/\\/g, '/') + '?_t=' + Date.now() });
  const t0 = Date.now();
  const marks = [150, 700, 1200, 2000];
  for (let i = 0; i < marks.length; i++) {
    const wait = marks[i] - (Date.now() - t0);
    if (wait > 0) await sleep(wait);
    await shot('anim-' + tag + '-' + marks[i] + '.png');
    if (i === 0 || i === 2) console.log(tag + ' @' + marks[i] + 'ms: ' + await ev(probe));
  }
}
ws.close();
