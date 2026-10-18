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
const grab = async (n) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x: 856, y: 4, width: 100, height: 58, scale: 5 } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_w=" + Date.now() });
await sleep(3400);
errs.length = 0;
console.log("三个按钮: " + await ev("JSON.stringify([].map.call(document.querySelectorAll(\".ctrl-dot\"),function(d){return {act:d.getAttribute(\"data-act\"),tip:d.getAttribute(\"data-tip\"),ico:!!d.querySelector(\".ctrl-ico svg\"),color:getComputedStyle(d).color};}))"));
await grab("wctrl-normal.png");

/* 悬停第 2 个 1 秒：不该弹 */
const b2 = JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelectorAll(\".ctrl-dot\")[1].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})())"));
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: b2.x, y: b2.y });
await sleep(1000);
console.log("悬停 1.0s 后 tip-on: " + await ev("document.querySelectorAll(\".ctrl-dot\")[1].classList.contains(\"tip-on\")") + "  (应为 false)");
await sleep(1400);
console.log("悬停 2.4s 后 tip-on: " + await ev("document.querySelectorAll(\".ctrl-dot\")[1].classList.contains(\"tip-on\")") + "  (应为 true)");
console.log("  说明文字: " + JSON.stringify(await ev("document.querySelectorAll(\".ctrl-tip\")[1].textContent")));
await grab("wctrl-tip.png");

/* 移开应立刻收起 */
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 400, y: 300 });
await sleep(400);
console.log("移开后 tip-on: " + await ev("document.querySelectorAll(\".ctrl-dot\")[1].classList.contains(\"tip-on\")") + "  (应为 false)");

/* 点击回调 */
await ev("window.__hit=null; window.ULX_ON_WINCTRL=function(a){window.__hit=a;}; document.querySelectorAll(\".ctrl-dot\")[0].click();");
await sleep(200);
console.log("点左按钮回调: " + await ev("window.__hit") + "  (应 back)");
await ev("document.querySelectorAll(\".ctrl-dot\")[2].click()");
await sleep(200);
console.log("点右按钮回调: " + await ev("window.__hit") + "  (应 close)");
console.log("ERRORS: " + JSON.stringify(errs));
ws.close();