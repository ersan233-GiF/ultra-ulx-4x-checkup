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
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mouseReleased' ? 0 : 1 });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') + '?role=superadmin&_t=' + Date.now() });
await sleep(4000);

const probe = 'JSON.stringify((function(){var l=document.getElementById("ulx-btn-list");var b=l.querySelectorAll(".sidebar-btn");' +
  'var e=b[0]; var r=e?e.getBoundingClientRect():null; var cs=e?getComputedStyle(e):null;' +
  'var pr=e?getComputedStyle(e.parentElement):null;' +
  'return {childCount:b.length, rect:r?{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}:null,' +
  'transform:cs?cs.transform:null, opacity:cs?cs.opacity:null, visibility:cs?cs.visibility:null, display:cs?cs.display:null,' +
  'listH:l.offsetHeight, listDisplay:pr?pr.display:null, bodyClass:document.body.className,' +
  'inlineStyle:e?e.getAttribute("style"):null};})())';

console.log('点击前:', await ev(probe));
const r3 = JSON.parse(await ev('JSON.stringify((function(){var b=document.querySelectorAll(".sidebar-btn")[2];var r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())'));
await mouse('mousePressed', r3.x, r3.y);
await sleep(80);
await mouse('mouseReleased', r3.x, r3.y);
await sleep(800);
console.log('点击后:', await ev(probe));
console.log('选中项 class:', await ev('(document.querySelector(".sidebar-btn.is-selected")||{}).className'));
ws.close();
