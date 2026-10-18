import fs from 'node:fs';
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
const grab = async (n, x, y, w, h, k) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: k } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_t=" + Date.now() });
await sleep(3400);
for (const i of [0, 1, 2]) {
  const b = JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelectorAll(\".ctrl-dot\")[" + i + "].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})())"));
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 300, y: 300 });
  await sleep(300);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: b.x, y: b.y });
  await sleep(2400);
  const on = await ev("document.querySelectorAll(\".ctrl-dot\")[" + i + "].classList.contains(\"tip-on\")");
  console.log("按钮 " + i + " tip-on=" + on + "  文字=" + JSON.stringify(await ev("document.querySelectorAll(\".ctrl-tip\")[" + i + "].textContent")));
  await grab("wctrl-tip-" + i + ".png", 620, 2, 340, 40, 3);
}
ws.close();