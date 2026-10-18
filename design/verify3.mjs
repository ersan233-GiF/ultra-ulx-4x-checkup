import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const SAMPLER = fs.readFileSync(path.join(DIR, "_gap_sampler.js"), "utf8");
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const tab = list.find(x => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.addScriptToEvaluateOnNewDocument", { source: SAMPLER });

/* ===== 复测 1：开机动画期间 5px 间距是否恒定 ===== */
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_v=" + Date.now() });
await sleep(2600);
const s1 = JSON.parse(await ev("JSON.stringify(window.__S)"));
const win = s1.filter(r => r[0] >= 580 && r[0] <= 1100);
let mn = 99, mx = -99, bad = 0;
for (const r of win) { if (r[1] < mn) mn = r[1]; if (r[1] > mx) mx = r[1]; if (Math.abs(r[1] - 5) > 0.6) bad++; }
console.log("复测1 开机动画 t=580..1100ms :  间距 min=" + mn.toFixed(2) + " max=" + mx.toFixed(2) + "  偏离5px的帧数=" + bad + "/" + win.length);

/* ===== 复测 3：把 .sidebar-btn 的 transform 设 none，7 个图标是否还在各自按钮内 ===== */
const before = await ev("JSON.stringify([].map.call(document.querySelectorAll(\".sidebar-btn-ico\"),function(e){var r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)];}))");
await ev("[].forEach.call(document.querySelectorAll(\".sidebar-btn\"),function(b){b.style.transform=\"none\";})");
await sleep(300);
const after = await ev("JSON.stringify([].map.call(document.querySelectorAll(\".sidebar-btn-ico\"),function(e){var r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)];}))");
const btnY = await ev("JSON.stringify([].map.call(document.querySelectorAll(\".sidebar-btn\"),function(b){var r=b.getBoundingClientRect();return Math.round(r.y+r.height/2);}))");
const bA = JSON.parse(before), aA = JSON.parse(after), bY = JSON.parse(btnY);
const unique = new Set(aA.map(p => p[1])).size;
let inside = 0;
aA.forEach((p, k) => { if (Math.abs((p[1] + 8) - bY[k]) <= 2) inside++; });
console.log("复测3 transform:none 后 :  " + aA.length + " 个图标，不同的 y 值 " + unique + " 个，落在各自按钮内的 " + inside + "/" + aA.length);
console.log("       图标 y: " + aA.map(p => p[1]).join(", "));
console.log("       按钮中心 y: " + bY.join(", "));
ws.close();