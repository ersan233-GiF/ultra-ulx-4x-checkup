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
const ev = async (e) => (await send('Runtime.evaluate', { returnByValue: true, expression: e })).result.result.value;
const shot = async (n) => { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(DIR, 'shots', n), Buffer.from(s.result.data, 'base64')); };
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mouseReleased' ? 0 : 1 });
const click = async (x, y) => { await mouse('mousePressed', x, y); await sleep(60); await mouse('mouseReleased', x, y); await sleep(400); };
const mid = async (sel, i) => JSON.parse(await ev('JSON.stringify((function(){var r=document.querySelectorAll("' + sel + '")[' + i + '].getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())'));

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 810, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'v2/index.html').replace(/\\/g, '/') + '?role=superadmin&theme=linear&_t=' + Date.now() });
await sleep(1600);
console.log('导航项:', await ev('document.querySelectorAll(".nav-item").length'), '| 当前选中:', await ev('document.querySelectorAll(\'.nav-item[aria-current]\').length'));

/* 1. 点击导航 */
const n2 = await mid('.nav-item', 2);
await click(n2.x, n2.y);
console.log('1 点击第3项后 aria-current:', await ev('(document.querySelector(".nav-item[aria-current]")||{}).textContent'), '| 标题:', await ev('document.getElementById("content-title").textContent'));
await shot('v2-1-selected.png');

/* 2. 用户菜单 */
const uc = await mid('#user-card', 0);
await click(uc.x, uc.y);
console.log('2 用户菜单 open:', await ev('document.getElementById("user-menu").classList.contains("is-open")'), '| 项数:', await ev('document.querySelectorAll("#user-menu .menu-item").length'));
await shot('v2-2-usermenu.png');
await mouse('mousePressed', 800, 300); await sleep(60); await mouse('mouseReleased', 800, 300); await sleep(300);
console.log('   点外部后 open:', await ev('document.getElementById("user-menu").classList.contains("is-open")'));

/* 3. 拖拽排序 */
const names0 = await ev('JSON.stringify([].map.call(document.querySelectorAll(".nav-item .label"),function(b){return b.textContent}))');
console.log('3 拖动前:', names0);
const a = await mid('.nav-item', 0), b = await mid('.nav-item', 3);
await mouse('mousePressed', a.x, a.y); await sleep(400);
console.log('   长按后 class:', await ev('document.querySelectorAll(".nav-item")[0].className'));
for (let i = 1; i <= 5; i++) { await mouse('mouseMoved', a.x, a.y + (b.y - a.y) * i / 5); await sleep(60); }
await shot('v2-3-drag.png');
await mouse('mouseReleased', a.x, b.y); await sleep(500);
console.log('   拖动后:', await ev('JSON.stringify([].map.call(document.querySelectorAll(".nav-item .label"),function(b){return b.textContent}))'));
console.log('   选中仍是:', await ev('(document.querySelector(".nav-item[aria-current]")||{}).textContent'));
await shot('v2-4-after.png');

/* 4. 搜索过滤 */
await ev('var s=document.getElementById("search"); s.value="地"; s.dispatchEvent(new Event("input"))');
await sleep(300);
console.log('4 搜索"地"后剩:', await ev('document.querySelectorAll(".nav-item").length'));
await ev('var s=document.getElementById("search"); s.value=""; s.dispatchEvent(new Event("input"))');
await sleep(200);
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
