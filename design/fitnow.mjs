import fs from 'node:fs';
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
const grab = async (n, y, h) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x: 4, y, width: 170, height: h, scale: 4 } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_n=" + Date.now() });
await sleep(3400);
errs.length = 0;

/* 灌真实长度数据 */
await ev("(function(){document.getElementById(\"usr-val-1\").textContent=\"SomePlayerName\";document.getElementById(\"usr-val-2\").textContent=\"STEAM_0:1:12345678\";})()");
await sleep(300);
const fitExpr = "JSON.stringify([].filter.call(document.querySelectorAll(\"#ulx-userpanel span\"),function(e){return e.clientWidth>0&&e.textContent.trim();}).map(function(e){return {t:e.textContent.slice(0,20),ok:e.scrollWidth<=e.clientWidth+1,sw:e.scrollWidth,cw:e.clientWidth};}))";
console.log("收起态: " + await ev(fitExpr));
console.log("卡片: " + await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();var m=document.getElementById(\"ulx-user-main\").getBoundingClientRect();return {card:[Math.round(r.y),Math.round(r.height)],handle:Math.round(m.height)};})())"));
await grab("fit-now-closed.png", 444, 60);

/* 展开 */
const b = JSON.parse(await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+25};})())"));
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: b.x, y: b.y, button: "left", clickCount: 1, buttons: 1 });
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b.x, y: b.y, button: "left", clickCount: 1, buttons: 0 });
await sleep(800);
console.log("展开态: " + await ev(fitExpr));
console.log("几何: " + await ev("JSON.stringify((function(){var c=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();var s=document.getElementById(\"ulx-sidebar\").getBoundingClientRect();var e=document.getElementById(\"ulx-user-expand\").getBoundingClientRect();return {card:[Math.round(c.y),Math.round(c.height)],cardBottom:Math.round(c.bottom),expandH:Math.round(e.height),gap:Math.round(c.top-s.bottom)};})())"));
await grab("fit-now-open.png", 410, 96);
console.log("ERRORS: " + JSON.stringify(errs));
ws.close();