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
const url = "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_r=" + Date.now();
await send("Page.navigate", { url: url });
for (const ms of [1000, 1600, 2400, 3600]) {
  await sleep(ms === 1000 ? 1000 : 600);
  const cls = await ev("document.documentElement.className");
  const h = await ev("document.getElementById(\"ulx-sidebar\").style.height || getComputedStyle(document.getElementById(\"ulx-sidebar\")).height");
  const sideB = await ev("Math.round(document.getElementById(\"ulx-sidebar\").getBoundingClientRect().bottom)");
  const cardY = await ev("Math.round(document.getElementById(\"ulx-userpanel\").getBoundingClientRect().top)");
  const hasNorm = await ev("typeof (window.ULX_USERMENU && ULX_USERMENU.normalize)");
  console.log("t=" + ms + "ms  class=\"" + cls + "\"  侧栏高=" + h + "  底边=" + sideB + "  卡片顶=" + cardY + "  间距=" + (cardY - sideB) + "  normalize=" + hasNorm);
}
ws.close();