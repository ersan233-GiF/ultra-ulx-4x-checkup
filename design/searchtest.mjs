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
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_r=" + Date.now() });
await sleep(2400);

const CLIP = { x: 6, y: 40, width: 168, height: 32, scale: 3 };
async function grab(name) {
  const s = await send("Page.captureScreenshot", { format: "png", clip: CLIP });
  fs.writeFileSync(path.join(DIR, "shots", name), Buffer.from(s.result.data, "base64"));
}
console.log("搜索框 rect:", await ev("JSON.stringify(document.getElementById(\"ulx-search\").getBoundingClientRect())"));
console.log("图标 svg 数:", await ev("document.querySelectorAll(\".ulx-search-ico svg\").length"), " 清除按钮 svg 数:", await ev("document.querySelectorAll(\".ulx-search-clear svg\").length"));

await grab("sb-1-default.png");
const box = JSON.parse(await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-search\").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})())"));
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y });
await sleep(350);
await grab("sb-2-hover.png");
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1, buttons: 1 });
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1, buttons: 0 });
await sleep(400);
await grab("sb-3-focus.png");
await ev("var i=document.querySelector(\"#ulx-search input\"); i.value=\"ulx_slay\"; i.dispatchEvent(new Event(\"input\"));");
await sleep(350);
console.log("has-value 类:", await ev("document.getElementById(\"ulx-search\").classList.contains(\"has-value\")"));
await grab("sb-4-value.png");
await ev("document.querySelector(\".ulx-search-clear\").click()");
await sleep(300);
console.log("清除后 value:", JSON.stringify(await ev("document.querySelector(\"#ulx-search input\").value")), " has-value:", await ev("document.getElementById(\"ulx-search\").classList.contains(\"has-value\")"));
console.log("ERRORS:", JSON.stringify(errs));
ws.close();