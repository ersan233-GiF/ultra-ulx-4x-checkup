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
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__S = [];\n(function tick(){\n  var bt = document.querySelectorAll('.sidebar-btn')[0];\n  var b5 = document.querySelectorAll('.sidebar-btn')[5];\n  var up = document.getElementById('ulx-userpanel');\n  if (bt && up) {\n    var a = new DOMMatrixReadOnly(getComputedStyle(bt).transform);\n    var c = new DOMMatrixReadOnly(getComputedStyle(b5).transform);\n    var u = new DOMMatrixReadOnly(getComputedStyle(up).transform);\n    window.__S.push([performance.now(), a.m41, c.m41, u.m42]);\n  }\n  if (window.__S.length < 400) requestAnimationFrame(tick);\n})();" });

function analyse(tag, s) {
  const t0 = s[0][0];
  // 找 btn0 开始动的那一刻作为 Phase2 基准
  let start = null;
  for (const r of s) { if (r[1] > -157.4) { start = r[0]; break; } }
  if (start === null) { console.log(tag + ": 按钮未动"); return; }
  console.log("\n=== " + tag + " ===  Phase2 起点 t=" + Math.round(start - t0) + "ms  (期望 500)");
  console.log("   t-500   btn0.x    期望     偏差    btn5.x   userpanel.y");
  let maxDev = 0;
  for (const r of s) {
    const tt = r[0] - start;
    if (tt < -5 || tt > 320) continue;
    const expect = -157.5 * (1 - Math.max(0, Math.min(1, tt / 300)));
    const dev = r[1] - expect;
    if (Math.abs(dev) > Math.abs(maxDev)) maxDev = dev;
    if ([30,90,150,210,270].some(function(m){return Math.abs(tt-m)<18;}))
      console.log("  " + String(Math.round(tt)).padStart(6) + "  " + r[1].toFixed(1).padStart(8) + "  " + expect.toFixed(1).padStart(8) + "  " + dev.toFixed(2).padStart(6) + "  " + r[2].toFixed(1).padStart(7) + "  " + r[3].toFixed(1).padStart(9));
  }
  console.log("  -> 按钮最大偏差 " + maxDev.toFixed(2) + "px");
}

for (const [tag, page] of [["orig(无transition)", "app-original/index.html"], ["mine(已修)", "app/index.html"]]) {
  await send("Page.navigate", { url: "file:///" + path.join(DIR, page).replace(/\\/g, "/") + "?_t=" + Date.now() });
  await sleep(2400);
  const s = JSON.parse(await ev("JSON.stringify(window.__S)"));
  if (s.length) analyse(tag, s); else console.log(tag + ": 无采样");
}
ws.close();