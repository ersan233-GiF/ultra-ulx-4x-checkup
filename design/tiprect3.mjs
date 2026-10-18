import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const tab = list.find(x => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_q=" + Date.now() });
await sleep(3600);
errs.length = 0;
console.log("初始: " + await ev("JSON.stringify((function(){var g=document.getElementById(\"ulx-ctrl-dots\").getBoundingClientRect();var t=document.getElementById(\"ulx-ctrl-tip\").getBoundingClientRect();var b=[].map.call(document.querySelectorAll(\".ctrl-dot\"),function(d){var r=d.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right)];});return {group:[Math.round(g.left),Math.round(g.right)],tip:[Math.round(t.left),Math.round(t.right)],buttons:b};})())"));
for (const i of [0, 1, 2]) {
  const wb = JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelectorAll(\".ctrl-dot\")[\"+i+\"].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})())"));
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 300, y: 300 });
  await sleep(350);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: wb.x, y: wb.y });
  await sleep(1500);
  console.log("hover 按钮" + i + ": show=" + await ev("document.getElementById(\"ulx-ctrl-tip\").classList.contains(\"is-show\")") + " 文字=" + JSON.stringify(await ev("document.getElementById(\"ulx-ctrl-tip\").textContent")) + " 遮挡=" + await ev("JSON.stringify((function(){var t=document.getElementById(\"ulx-ctrl-tip\").getBoundingClientRect();var o=[];document.querySelectorAll(\".ctrl-dot\").forEach(function(d,i){var r=d.getBoundingClientRect();var ox=Math.min(t.right,r.right)-Math.max(t.left,r.left);var oy=Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top);if(ox>0&&oy>0)o.push(i+\":\"+Math.round(ox)+\"x\"+Math.round(oy));});return o;})())") + " 位置=" + await ev("JSON.stringify((function(){var g=document.getElementById(\"ulx-ctrl-dots\").getBoundingClientRect();var t=document.getElementById(\"ulx-ctrl-tip\").getBoundingClientRect();var b=[].map.call(document.querySelectorAll(\".ctrl-dot\"),function(d){var r=d.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right)];});return {group:[Math.round(g.left),Math.round(g.right)],tip:[Math.round(t.left),Math.round(t.right)],buttons:b};})())"));
}
console.log("ERRORS: " + JSON.stringify(errs));
ws.close();