import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const tab = list.find(x => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_bb=" + Date.now() });
await sleep(3300);
const q = "JSON.stringify((function(){var host=document.getElementById(\"ulx-bottombar\").getBoundingClientRect();"
  + "var out=[];var kids=document.getElementById(\"ulx-bottombar\").children;"
  + "for(var i=0;i<kids.length;i++){var e=kids[i];var r=e.getBoundingClientRect();"
  + "out.push({id:e.id||e.className,rel:+ (r.x-host.x).toFixed(1),w:+r.width.toFixed(1),r:+(r.x-host.x+r.width).toFixed(1),txt:(e.textContent||\"\").slice(0,10)});}"
  + "return out;})())";
const arr = JSON.parse(await ev(q));
console.log("元素           相对x   宽    右边界   文本");
let prev = null;
for (const e of arr) {
  const gap = prev === null ? "" : ("  与上一个间距 " + (e.rel - prev).toFixed(1));
  console.log("  " + String(e.id).padEnd(14) + String(e.rel).padStart(6) + String(e.w).padStart(7) + String(e.r).padStart(8) + "   " + e.txt + gap);
  prev = e.r;
}
ws.close();