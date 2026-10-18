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

const visible = 'JSON.stringify((function(){var b=document.querySelectorAll(".sidebar-btn");var out=[];for(var i=0;i<b.length;i++){var r=b[i].getBoundingClientRect();out.push(Math.round(r.x));}return {n:b.length,xs:out};})())';

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') + '?role=superadmin&_t=' + Date.now() });
await sleep(4000);
console.log('1 默认  :', await ev(visible), '选中数', await ev('document.querySelectorAll(".sidebar-btn.is-selected").length'));
await shot('fx-1-default.png');

const c = JSON.parse(await ev('JSON.stringify((function(){var b=document.querySelectorAll(".sidebar-btn")[2];var r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())'));
await mouse('mouseMoved', c.x, c.y); await sleep(300);
console.log('2 hover :', await ev(visible));
await shot('fx-2-hover.png');

await mouse('mousePressed', c.x, c.y); await sleep(70); await mouse('mouseReleased', c.x, c.y); await sleep(700);
console.log('3 点击后:', await ev(visible), '选中', await ev('(document.querySelector(".sidebar-btn.is-selected")||{}).textContent'));
await shot('fx-3-clicked.png');

await mouse('mousePressed', c.x, c.y); await sleep(450);
console.log('4 长按  :', await ev(visible));
await mouse('mouseMoved', c.x, c.y + 90); await sleep(200);
await shot('fx-4-dragging.png');
await mouse('mouseReleased', c.x, c.y + 90); await sleep(600);
console.log('5 拖后  :', await ev(visible), '顺序', await ev('JSON.stringify([].map.call(document.querySelectorAll(".sidebar-btn"),function(b){return b.textContent}))'), '选中仍为', await ev('(document.querySelector(".sidebar-btn.is-selected")||{}).textContent'));
await shot('fx-5-dropped.png');
console.log('ERRORS:', JSON.stringify(errs));
ws.close();
