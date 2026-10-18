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
  if (m.method === 'Runtime.exceptionThrown') errs.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || '').split('\n')[0]); };
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });

const shot = async (name) => {
  const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(DIR, 'shots', name), Buffer.from(s.result.data, 'base64'));
};
const evalJs = async (expr) => (await send('Runtime.evaluate', { returnByValue: true, expression: expr })).result.result.value;
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mouseReleased' ? 0 : 1 });

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') + '?role=superadmin' });
await sleep(2600);   // 等开机动画跑完

const before = await evalJs('JSON.stringify([].map.call(document.querySelectorAll(".sidebar-btn"),function(b){return b.textContent}))');
console.log('拖动前顺序:', before);
const rect = JSON.parse(await evalJs('JSON.stringify((function(){var b=document.querySelectorAll(".sidebar-btn");var r=b[0].getBoundingClientRect();var r3=b[3].getBoundingClientRect();return {x0:r.x+r.width/2,y0:r.y+r.height/2,x3:r3.x+r3.width/2,y3:r3.y+r3.height/2};})())'));
console.log('按钮0中心:', rect.x0.toFixed(0) + ',' + rect.y0.toFixed(0), ' 按钮3中心:', rect.x3.toFixed(0) + ',' + rect.y3.toFixed(0));

/* ---- 1. 按下 ---- */
await mouse('mousePressed', rect.x0, rect.y0);
await sleep(120);
await shot('ix-1-pressed.png');
console.log('按下态 class:', await evalJs('document.querySelectorAll(".sidebar-btn")[0].className'));

/* ---- 2. 长按 350ms 到位 ---- */
await sleep(420);
await shot('ix-2-armed.png');
console.log('长按后 class:', await evalJs('document.querySelectorAll(".sidebar-btn")[0].className'));

/* ---- 3. 拖动到第 4 个位置 ---- */
for (let i = 1; i <= 6; i++) {
  const y = rect.y0 + (rect.y3 - rect.y0) * (i / 6);
  await mouse('mouseMoved', rect.x0, y);
  await sleep(60);
}
await shot('ix-3-dragging.png');
console.log('拖动中 class:', await evalJs('document.querySelectorAll(".sidebar-btn")[0].className'));
console.log('让位位移:', await evalJs('JSON.stringify([].map.call(document.querySelectorAll(".sidebar-btn"),function(b){return b.style.transform||"-"}))'));

/* ---- 4. 松手落位 ---- */
await mouse('mouseReleased', rect.x0, rect.y3);
await sleep(500);
await shot('ix-4-dropped.png');
const after = await evalJs('JSON.stringify([].map.call(document.querySelectorAll(".sidebar-btn"),function(b){return b.textContent}))');
console.log('落位后顺序:', after);
console.log('localStorage :', await evalJs('window.localStorage.getItem("ulx-module-order")'));
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
