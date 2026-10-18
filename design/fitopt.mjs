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

async function load() {
  await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_v=" + Date.now() });
  await sleep(3300);
  await ev("(function(){document.getElementById(\"usr-val-1\").textContent=\"SomePlayerName\";document.getElementById(\"usr-val-2\").textContent=\"STEAM_0:1:12345678\";})()");
  await sleep(250);
}
const fit = "JSON.stringify([].map.call(document.querySelectorAll(\"#ulx-user-meta span\"),function(e){return {t:e.textContent.slice(0,18),ok:e.scrollWidth<=e.clientWidth+1,sw:e.scrollWidth,cw:e.clientWidth};}))";

/* 现状 */
await load();
console.log("现状      : " + await ev(fit));
await grab("opt-fit-now.png", 444, 60);

/* A 隐藏标签 */
await ev("document.getElementById(\"ulx-userpanel\").classList.add(\"no-labels\")");
await sleep(250);
console.log("A 隐藏标签: " + await ev(fit));
await grab("opt-fit-A.png", 444, 60);

/* C steamID 值独占一行 */
await load();
await ev("(function(){var s=document.createElement(\"style\");s.textContent=\"#usr-val-2{grid-column:1/-1}#usr-lbl-2{grid-column:1/-1;font-size:9px}#ulx-user-main{height:62px}#ulx-userpanel{top:439px!important;height:62px!important}\";document.head.appendChild(s);})()");
await sleep(250);
console.log("C 值独占行: " + await ev(fit));
await grab("opt-fit-C.png", 436, 70);
ws.close();