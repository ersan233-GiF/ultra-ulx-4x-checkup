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
const shot = async (n) => { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(DIR, 'shots', n), Buffer.from(s.result.data, 'base64')); };
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mouseReleased' ? 0 : 1 });
const ev = async (e) => (await send('Runtime.evaluate', { returnByValue: true, expression: e })).result.result.value;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') + '?role=superadmin&_t=' + Date.now() });
await sleep(2600);

/* 1. 默认态 —— 不应有任何高亮 */
await shot('st-1-default.png');
console.log('默认态 选中数:', await ev('document.querySelectorAll(".sidebar-btn.is-selected").length'));

const r3 = JSON.parse(await ev('JSON.stringify((function(){var b=document.querySelectorAll(".sidebar-btn")[2];var r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())'));

/* 2. hover */
await mouse('mouseMoved', r3.x, r3.y);
await sleep(300);
await shot('st-2-hover.png');

/* 3. 单击选中 */
await mouse('mousePressed', r3.x, r3.y);
await sleep(80);
await mouse('mouseReleased', r3.x, r3.y);
await sleep(500);
await shot('st-3-selected.png');
console.log('单击后 选中项:', await ev('(document.querySelector(".sidebar-btn.is-selected")||{}).textContent'));
console.log('aria-selected:', await ev('(document.querySelector(".sidebar-btn.is-selected")||{}).getAttribute && document.querySelector(".sidebar-btn.is-selected").getAttribute("aria-selected")'));

/* 4. 长按待拖 */
await mouse('mousePressed', r3.x, r3.y);
await sleep(450);
await shot('st-4-armed.png');
console.log('长按 class:', await ev('document.querySelectorAll(".sidebar-btn")[2].className'));
await mouse('mouseReleased', r3.x, r3.y);
await sleep(300);
await shot('st-5-after.png');
console.log('长按未拖动后 选中项仍为:', await ev('(document.querySelector(".sidebar-btn.is-selected")||{}).textContent'));
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
