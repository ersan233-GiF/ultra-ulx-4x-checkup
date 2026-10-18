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
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_r=" + Date.now() });
await sleep(2400);
const o = JSON.parse(await ev("JSON.stringify((function(){var g=function(s){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return {x:+r.x.toFixed(1),w:+r.width.toFixed(1),c:+(r.x+r.width/2).toFixed(2),r:+(r.x+r.width).toFixed(1)};};var btns=document.querySelectorAll(\".sidebar-btn\");var b0=btns[0].getBoundingClientRect();return {canvas:g(\"#ulx-canvas\"),sidebar:g(\"#ulx-sidebar\"),search:g(\"#ulx-search\"),btn0:{x:+b0.x.toFixed(1),w:+b0.width.toFixed(1),c:+(b0.x+b0.width/2).toFixed(2),r:+(b0.x+b0.width).toFixed(1)},mainHdr:g(\"#ulx-mainpanelhdr\"),mainPanel:g(\"#ulx-mainpanel\"),topbar:g(\"#ulx-topbar\")};})())"));
console.log("元素           x      宽    右边界    中心");
for (const k of Object.keys(o)) {
  const v = o[k]; if (!v) { console.log("  " + k + " (无)"); continue; }
  console.log("  " + k.padEnd(12) + String(v.x).padStart(7) + String(v.w).padStart(7) + String(v.r).padStart(9) + String(v.c).padStart(9));
}
const f = (n) => (Math.round(n * 100) / 100);
console.log("");
console.log("侧栏中心 " + o.sidebar.c + " | 搜索框中心 " + o.search.c + " | 偏差 " + f(o.search.c - o.sidebar.c));
console.log("侧栏中心 " + o.sidebar.c + " | 按钮中心   " + o.btn0.c + " | 偏差 " + f(o.btn0.c - o.sidebar.c));
console.log("搜索框宽 " + o.search.w + " | 按钮宽 " + o.btn0.w + " | 窄了 " + f(o.btn0.w - o.search.w));
console.log("搜索框左边距 " + f(o.search.x - o.sidebar.x) + " | 右边距 " + f(o.sidebar.r - o.search.r));
console.log("按钮左边距   " + f(o.btn0.x - o.sidebar.x) + " | 右边距 " + f(o.sidebar.r - o.btn0.r));
console.log("搜索框圆角 " + await ev("getComputedStyle(document.getElementById(\"ulx-search\")).borderRadius"));
ws.close();