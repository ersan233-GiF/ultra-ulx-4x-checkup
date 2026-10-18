import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const t = list.find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") errs.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || "").split("\n")[0]); };
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, buttons: type === "mouseReleased" ? 0 : 1 });
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 810, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "v2/index.html").replace(/\\/g, "/") + "?role=superadmin&theme=linear&_r=" + Date.now() });
await sleep(1600);
const names0 = await ev("JSON.stringify([].slice.call(document.querySelectorAll(\".nav-item .label\")).map(function(b){return b.textContent}))");
console.log("拖动前:", names0);
const g = JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelectorAll(\".nav-item .grip\")[0].getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())"));
const d = JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelectorAll(\".nav-item\")[3].getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())"));
console.log("手柄坐标 " + g.x.toFixed(0) + "," + g.y.toFixed(0) + "   目标项3 " + d.x.toFixed(0) + "," + d.y.toFixed(0));
await mouse("mousePressed", g.x, g.y);
await sleep(60);   /* 只等 60ms，远小于 320ms 长按阈值 */
const cls = await ev("document.querySelectorAll(\".nav-item\")[0].className");
console.log("按下手柄 60ms 后 class:", cls, cls.indexOf("is-armed") >= 0 ? "  <- 立即进入拖动" : "  <- 未立即拖动");
for (let i = 1; i <= 5; i++) { await mouse("mouseMoved", g.x, g.y + (d.y - g.y) * i / 5); await sleep(50); }
const s = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
fs.writeFileSync(path.join(DIR, "shots", "grip-drag.png"), Buffer.from(s.result.data, "base64"));
await mouse("mouseReleased", g.x, d.y);
await sleep(500);
console.log("拖动后:", await ev("JSON.stringify([].slice.call(document.querySelectorAll(\".nav-item .label\")).map(function(b){return b.textContent}))"));
console.log("ERRORS:", JSON.stringify(errs));
ws.close();