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
const ev = async (e) => { const r = await send("Runtime.evaluate", { returnByValue: true, expression: e }); return r.result.result ? r.result.result.value : ("抛错:" + ((r.result.exceptionDetails||{}).text||"")); };
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
const url = "file:///" + path.join(DIR, "preview.html").replace(/\\/g, "/") + "?t=" + Date.now();
await send("Page.navigate", { url });
await sleep(5200);

/* 在父页里数 iframe 的 load 次数 */
console.log("装计数器: " + await ev("(function(){window.__loads=0;var f=document.getElementById(\"frame\");f.addEventListener(\"load\",function(){window.__loads++;});return \"ok\";})()"));
await sleep(400);
const n0 = await ev("window.__loads");
console.log("基线 load 次数: " + n0);

/* 触发 5 次 resize */
for (let i = 0; i < 5; i++) {
  await send("Emulation.setDeviceMetricsOverride", { width: 1400 + i * 25, height: 900 + i * 10, deviceScaleFactor: 1, mobile: false });
  await sleep(350);
}
await sleep(1200);
const n1 = await ev("window.__loads");
console.log("5 次 resize 后 load 次数: " + n1 + "  (新增 " + (n1 - n0) + ")");
console.log((n1 - n0) === 0 ? "=> resize 不再重载 iframe  ✓" : "=> 仍会重载  ✗");

/* 对照组：点「重播动画」应该 +1 */
const n2 = await ev("window.__loads");
await ev("document.getElementById(\"replay\").click()");
await sleep(1500);
const n3 = await ev("window.__loads");
console.log("点重播后 load 次数: " + n3 + "  (新增 " + (n3 - n2) + ")  " + ((n3 - n2) > 0 ? "✓ 该重载时确实重载" : "✗ 重播失效"));
console.log("ERRORS: " + JSON.stringify(errs));
ws.close();