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
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_au=" + Date.now() });
await sleep(3300);
const expr = "JSON.stringify((function(){var g=function(sel,host){var e=document.querySelector(sel);if(!e)return null;var r=e.getBoundingClientRect();var hr=document.querySelector(host).getBoundingClientRect();return {x:Math.round(r.x-hr.x),y:Math.round(r.y-hr.y),w:Math.round(r.width),h:Math.round(r.height)};};return {"
  + "\"顶栏标题\":g(\"#ulx-topbar-title\",\"#ulx-topbar\"),"
  + "\"控件组\":g(\"#ulx-ctrl-dots\",\"#ulx-topbar\"),"
  + "\"控件1\":g(\".ctrl-min\",\"#ulx-topbar\"),"
  + "\"控件3\":g(\".ctrl-close\",\"#ulx-topbar\"),"
  + "\"搜索框\":g(\"#ulx-search\",\"#ulx-sidebar\"),"
  + "\"按钮1\":g(\".sidebar-btn\",\"#ulx-sidebar\"),"
  + "\"头像\":g(\"#ulx-avatar\",\"#ulx-userpanel\"),"
  + "\"状态灯左\":g(\"#ulx-status-dot\",\"#ulx-bottombar\"),"
  + "\"服务器标签\":g(\"#btm-srv-lbl\",\"#ulx-bottombar\"),"
  + "\"日期\":g(\"#ulx-btm-date\",\"#ulx-bottombar\"),"
  + "\"ping\":g(\"#ulx-btm-ping\",\"#ulx-bottombar\"),"
  + "\"状态灯右\":g(\"#ulx-ping-dot\",\"#ulx-bottombar\")};})())";
const o = JSON.parse(await ev(expr));

/* 草图（相对各自容器的坐标，容器本身渲染时有 +1 边框偏移，故 x,y 再减 1）*/
const SPEC = {
  "顶栏标题":  { x: 0,  y: 0,  w: 70,  h: 30 },
  "控件1":     { x: 875,y: 5,  w: 20,  h: 20 },
  "控件3":     { x: 925,y: 5,  w: 20,  h: 20 },
  "头像":      { x: 5,  y: 5,  w: 40,  h: 40 },
  "状态灯左":  { x: 12, y: 12, w: 6,   h: 6  },
  "服务器标签":{ x: 15, y: 0,  w: 55,  h: 30 },
};
console.log("元素         实测(相对容器)              草图(相对容器)           差异");
for (const k of Object.keys(o)) {
  const v = o[k]; if (!v) { console.log("  " + k + " 缺失"); continue; }
  const sp = SPEC[k];
  const mine = "[" + v.x + "," + v.y + "] " + v.w + "x" + v.h;
  const spec = sp ? "[" + sp.x + "," + sp.y + "] " + sp.w + "x" + sp.h : "-";
  const diff = sp ? ("dx=" + (v.x - sp.x) + " dy=" + (v.y - sp.y) + " dw=" + (v.w - sp.w) + " dh=" + (v.h - sp.h)) : "";
  console.log("  " + k.padEnd(11) + mine.padEnd(28) + spec.padEnd(24) + diff);
}
ws.close();