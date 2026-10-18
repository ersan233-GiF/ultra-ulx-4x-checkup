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
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    errs.push({ text: d.text, cls: d.exception && d.exception.className, desc: d.exception && d.exception.description, line: d.lineNumber, col: d.columnNumber, url: (d.url || "").slice(-40) });
  } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_e=" + Date.now() });
await sleep(3600);
console.log("页面加载后错误数: " + errs.length);
console.log(JSON.stringify(errs, null, 1).slice(0, 1500));

// 再点一次抽屉，看是否产生新错误
const n0 = errs.length;
const box = JSON.parse(await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+25};})())"));
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1, buttons: 1 });
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1, buttons: 0 });
await sleep(900);
console.log("\n点抽屉后新增错误: " + (errs.length - n0));
console.log(JSON.stringify(errs.slice(n0), null, 1).slice(0, 1200));
ws.close();