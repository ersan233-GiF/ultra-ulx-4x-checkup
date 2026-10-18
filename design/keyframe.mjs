import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const SAMPLER = fs.readFileSync(path.join(DIR, "_sampler.js"), "utf8");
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
await send("Page.addScriptToEvaluateOnNewDocument", { source: SAMPLER });

const res = {};
const cases = [["orig", "app-original/index.html"], ["mine", "app/index.html"]];
for (const pair of cases) {
  const tag = pair[0], page = pair[1];
  const url = "file:///" + path.join(DIR, page).replace(/\\/g, "/") + "?_t=" + Date.now();
  await send("Page.navigate", { url: url });
  await sleep(2400);
  const s = JSON.parse(await ev("JSON.stringify(window.__S)"));
  const t0 = s[0][0];
  let best = s[0], bd = 1e9;
  for (const r of s) { const d = Math.abs((r[0] - t0) - 750); if (d < bd) { bd = d; best = r; } }
  res[tag] = { at: Math.round(best[0] - t0), top: best[1], h: best[2], sbH: best[3], search: best[4], b0: best[5], b5: best[6] };
  const b = res[tag];
  console.log(tag + " @t=" + b.at + "ms:  主面板 top=" + b.top + " h=" + b.h + "  侧栏 h=" + b.sbH + "  搜索 " + b.search.toFixed(1) + "  B1=" + b.b0.toFixed(1) + "  B6=" + b.b5.toFixed(1));
}

const o = res.orig, m = res.mine;
const f = (v) => (Math.round(v * 10) / 10).toString();
console.log("");
console.log("### 对照 drawio day8 关键帧（Phase2 走到 50%）");
console.log("  项目          期望     原稿     修复版    修复版-原稿");
console.log("  主面板 top    57.5     " + f(o.top) + "     " + f(m.top) + "     " + f(m.top - o.top));
console.log("  主面板 h      442.5    " + f(o.h) + "    " + f(m.h) + "    " + f(m.h - o.h));
console.log("  侧栏 h        432.5    " + f(o.sbH) + "    " + f(m.sbH) + "    " + f(m.sbH - o.sbH));
console.log("  搜索 y        -12.5    " + f(o.search) + "    " + f(m.search) + "    " + f(m.search - o.search));
console.log("  B1 x          -33.1    " + f(o.b0) + "    " + f(m.b0) + "    " + f(m.b0 - o.b0));
console.log("  B6 x          -157.5   " + f(o.b5) + "   " + f(m.b5) + "   " + f(m.b5 - o.b5));
ws.close();