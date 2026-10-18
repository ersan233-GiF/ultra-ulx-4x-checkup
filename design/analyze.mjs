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
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_a=" + Date.now() });
await sleep(3400);
const box = JSON.parse(await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+25};})())"));
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1, buttons: 1 });
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1, buttons: 0 });
await sleep(800);
const q = await ev("JSON.stringify((function(){"
  + "var g=function(s,label){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return {n:label,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),r:Math.round(r.right),b:Math.round(r.bottom)};};"
  + "var btns=document.querySelectorAll(\".ulx-um-btn\");"
  + "return [g(\"#ulx-userpanel\",\"卡片\"),g(\"#ulx-user-main\",\"把手\"),g(\"#ulx-avatar\",\"头像\"),g(\"#ulx-user-meta\",\"文字块\"),g(\"#usr-lbl-1\",\"名称标签\"),g(\"#usr-val-2\",\"steamID值\"),g(\"#ulx-user-expand\",\"抽屉\"),g(\".ulx-ue-row\",\"按钮行\"),g(\".ulx-ue-time\",\"时长行\"),{n:\"按钮1\",x:Math.round(btns[0].getBoundingClientRect().x),y:Math.round(btns[0].getBoundingClientRect().y),w:Math.round(btns[0].getBoundingClientRect().width),h:Math.round(btns[0].getBoundingClientRect().height),r:Math.round(btns[0].getBoundingClientRect().right),b:Math.round(btns[0].getBoundingClientRect().bottom)},{n:\"按钮2\",x:Math.round(btns[1].getBoundingClientRect().x),y:Math.round(btns[1].getBoundingClientRect().y),w:Math.round(btns[1].getBoundingClientRect().width),h:Math.round(btns[1].getBoundingClientRect().height),r:Math.round(btns[1].getBoundingClientRect().right),b:Math.round(btns[1].getBoundingClientRect().bottom)},g(\"#ulx-online-time\",\"时长值\")];})())");
const arr = JSON.parse(q);
console.log("元素         x    y   宽   高  右边界 底边");
for (const e of arr) if (e) console.log("  " + e.n.padEnd(10) + String(e.x).padStart(4) + String(e.y).padStart(5) + String(e.w).padStart(5) + String(e.h).padStart(5) + String(e.r).padStart(7) + String(e.b).padStart(6));
ws.close();