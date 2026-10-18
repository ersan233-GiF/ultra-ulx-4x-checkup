import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__S = [];\n(function tick(){\n  var tb = document.getElementById('ulx-topbar');\n  var bt = document.querySelector('.sidebar-btn');\n  if (tb && bt) {\n    var a = new DOMMatrixReadOnly(getComputedStyle(tb).transform);\n    var b = new DOMMatrixReadOnly(getComputedStyle(bt).transform);\n    window.__S.push([Math.round(performance.now()), Math.round(a.m42*10)/10, Math.round(b.m41*10)/10]);\n  }\n  if (window.__S.length < 300) requestAnimationFrame(tick);\n})();" });
const pages = [["mine", "app/index.html"], ["orig", "app-original/index.html"]];
for (const [tag, page] of pages) {
  await send("Page.navigate", { url: "file:///" + path.join(DIR, page).replace(/\\/g, "/") + "?_t=" + Date.now() });
  await sleep(2500);
  const raw = await ev("JSON.stringify(window.__S.filter(function(s){return s[0]<750;}))");
  const s = JSON.parse(raw);
  if (!s.length) { console.log(tag + ": 无采样"); continue; }
  const t0 = s[0][0];
  console.log("\n=== " + tag + " ===  样本 " + s.length);
  console.log("   t(ms)  topbar.y   线性期望    偏差    btn.x");
  let maxDev = 0;
  for (const r of s) {
    const tt = r[0] - t0;
    if (tt < 0 || tt > 520) continue;
    const expect = -35 * (1 - tt / 500);
    const dev = r[1] - expect;
    if (Math.abs(dev) > Math.abs(maxDev)) maxDev = dev;
    if ([100,200,300,400].some(function(m){return Math.abs(tt-m)<25;}))
      console.log("  " + String(tt).padStart(5) + "  " + String(r[1]).padStart(8) + "  " + expect.toFixed(1).padStart(9) + "  " + dev.toFixed(1).padStart(7) + "  " + String(r[2]).padStart(7));
  }
  console.log("  -> 与线性期望的最大偏差: " + maxDev.toFixed(2) + "px");
}
ws.close();