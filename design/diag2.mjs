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
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + path.join(DIR, 'app/index.html').replace(/\\/g, '/') + '?role=superadmin&_t=' + Date.now() });
await sleep(3000);

console.log(await ev('JSON.stringify((function(){' +
  'var b=document.querySelectorAll(".sidebar-btn");' +
  'var out=[];' +
  'for(var i=0;i<Math.min(b.length,3);i++){var e=b[i];var r=e.getBoundingClientRect();var cs=getComputedStyle(e);' +
  'out.push({i:i,text:e.textContent,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),' +
  'display:cs.display,opacity:cs.opacity,visibility:cs.visibility,transform:cs.transform,overflow:cs.overflow});}' +
  'var list=document.getElementById("ulx-btn-list");var lr=list.getBoundingClientRect();var lcs=getComputedStyle(list);' +
  'return {count:b.length, list:{x:Math.round(lr.x),y:Math.round(lr.y),w:Math.round(lr.width),h:Math.round(lr.height),overflow:lcs.overflow,display:lcs.display,visibility:lcs.visibility}, items:out};' +
'})())', null, 1));
ws.close();
