import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const t = list.find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 810, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "v2/index.html").replace(/\\/g, "/") + "?role=superadmin&theme=linear&_r=" + Date.now() });
await sleep(1500);
const q = await ev("JSON.stringify([].slice.call(document.querySelectorAll(\".nav-item\")).slice(0,3).map(function(el){"
  + "var ir=el.getBoundingClientRect();"
  + "var lr=el.querySelector(\".label\").getBoundingClientRect();"
  + "var cr=el.querySelector(\".ico\").getBoundingClientRect();"
  + "var gr=el.querySelector(\".grip\").getBoundingClientRect();"
  + "var gs=getComputedStyle(el.querySelector(\".grip\"));"
  + "return {item:[Math.round(ir.x),Math.round(ir.width)],itemCenter:Math.round(ir.x+ir.width/2),"
  + "label:[Math.round(lr.x),Math.round(lr.width)],labelCenter:Math.round(lr.x+lr.width/2),"
  + "ico:[Math.round(cr.x),Math.round(cr.width)],grip:[Math.round(gr.x),Math.round(gr.width)],"
  + "gripPos:gs.position,gripOpacity:gs.opacity};}))");
const rows = JSON.parse(q);
console.log("导航项  [x,宽]      项中心  标签[x,宽]   标签中心  偏差   图标x  手柄x  手柄position  opacity");
for (const r of rows) {
  console.log("  " + JSON.stringify(r.item).padEnd(14) + String(r.itemCenter).padStart(5) + "   " +
    JSON.stringify(r.label).padEnd(13) + String(r.labelCenter).padStart(6) + "  " +
    String(r.labelCenter - r.itemCenter).padStart(5) + "   " +
    String(r.ico[0]).padStart(5) + "  " + String(r.grip[0]).padStart(5) + "  " + r.gripPos.padEnd(11) + " " + r.gripOpacity);
}
ws.close();