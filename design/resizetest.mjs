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

// 打开预览控制台本身（不是它里面的 iframe）
await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file://' + '" + path.join(DIR, "preview.html").replace(/\\\\/g, "/") + "?t=" + Date.now() });
await sleep(5000);

// 在 iframe 里埋一个标记，重载会把它清掉
await ev("(function(){var w=document.getElementById(\"frame\").contentWindow;w.__marker=\"alive\";})()");
const before = await ev("(function(){var w=document.getElementById(\"frame\").contentWindow;return w.__marker||\"没了\";})()");
console.log("埋标记后: " + before);

// 触发 5 次 resize
for (let i = 0; i < 5; i++) {
  await send("Emulation.setDeviceMetricsOverride", { width: 1400 + i * 20, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
}
await sleep(800);
const after = await ev("(function(){var w=document.getElementById(\"frame\").contentWindow;return w.__marker||\"没了（被重载）\";})()");
console.log("5 次 resize 后: " + after);
console.log(after === "alive" ? "=> resize 不再重载 iframe ✓" : "=> 仍会重载 ✗");
console.log("ERRORS: " + JSON.stringify(errs));
ws.close();