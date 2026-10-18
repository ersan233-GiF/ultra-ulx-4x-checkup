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
const grab = async (n, y, h) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x: 4, y, width: 170, height: h, scale: 4 } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
const fit = "JSON.stringify([].filter.call(document.querySelectorAll(\"#ulx-user-meta span\"),function(e){return e.clientWidth>0;}).map(function(e){return e.textContent.slice(0,18)+(e.scrollWidth<=e.clientWidth+1?\" ✓\":\" ✗\");}))";

/* 现状 */
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_f1=" + Date.now() });
await sleep(3300);
await ev("(function(){document.getElementById(\"usr-val-1\").textContent=\"SomePlayerName\";document.getElementById(\"usr-val-2\").textContent=\"STEAM_0:1:12345678\";})()");
await sleep(250);
console.log("现状: " + await ev(fit));
await grab("opt-fit-now.png", 444, 60);

/* A：三个标签全部隐藏（含在线时长） */
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_f2=" + Date.now() });
await sleep(3300);
await ev("(function(){var s=document.createElement(\"style\");s.textContent=\"#usr-lbl-1,#usr-lbl-2,.ulx-um-time-lbl{display:none}#ulx-user-meta{grid-template-columns:minmax(0,1fr)}\"+\".ulx-um-time-lbl{display:none}\";document.head.appendChild(s);document.getElementById(\"usr-val-1\").textContent=\"SomePlayerName\";document.getElementById(\"usr-val-2\").textContent=\"STEAM_0:1:12345678\";})()");
await sleep(300);
console.log("A: " + await ev(fit));
await grab("opt-fit-A.png", 444, 60);

/* B：保留标签但缩短成「名 / ID / 时长」 */
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_f3=" + Date.now() });
await sleep(3300);
await ev("(function(){document.getElementById(\"usr-lbl-1\").textContent=\"名\";document.getElementById(\"usr-lbl-2\").textContent=\"ID\";document.querySelector(\".ulx-um-time-lbl\").textContent=\"时长\";document.getElementById(\"usr-val-1\").textContent=\"SomePlayerName\";document.getElementById(\"usr-val-2\").textContent=\"STEAM_0:1:12345678\";})()");
await sleep(300);
console.log("B: " + await ev(fit));
await grab("opt-fit-B.png", 444, 60);
ws.close();