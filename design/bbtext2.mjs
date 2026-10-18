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
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_t2=" + Date.now() });
await sleep(3300);
/* 这次用 Range 取文字本身的矩形，不是单元格 */
const q = "JSON.stringify((function(){var host=document.getElementById(\"ulx-bottombar\").getBoundingClientRect();var out=[];"
  + "var kids=document.getElementById(\"ulx-bottombar\").children;"
  + "for(var i=0;i<kids.length;i++){var e=kids[i];var rg=document.createRange();rg.selectNodeContents(e);var tr=rg.getBoundingClientRect();"
  + "var cb=e.getBoundingClientRect();"
  + "out.push({id:e.id||e.className,txt:e.textContent||\"\",cell:[+(cb.x-host.x).toFixed(1),+cb.width.toFixed(1)],text:[+(tr.x-host.x).toFixed(1),+tr.width.toFixed(1)]});}"
  + "return out;})())";
const arr = JSON.parse(await ev(q));
console.log("元素           单元格[x,w]      文字[x,w]        文字右边界   与前段文字间隙   文本");
let prevR = null;
for (const e of arr) {
  const tL = e.text[0], tW = e.text[1], tR = tL + tW;
  const gap = prevR === null ? "" : (tL - prevR).toFixed(1);
  console.log("  " + String(e.id).padEnd(14) + ("[" + e.cell[0] + "," + e.cell[1] + "]").padEnd(17) + ("[" + tL + "," + tW + "]").padEnd(16) + String(tR.toFixed(1)).padStart(10) + String(gap).padStart(13) + "   " + e.txt);
  prevR = tR;
}
ws.close();