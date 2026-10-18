import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab = list.find(x => x.type === "page" && x.url.includes("preview"));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
const grabWin = async (n, x, y, w, h, k) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: k } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
await sleep(4000);
/* 卡片里所有可见 span 的文字与位置 */
const dump = await ev("(function(){try{var d=frame.contentWindow.document;var out=[];d.querySelectorAll(\"#ulx-userpanel span, #ulx-userpanel button\").forEach(function(e){var r=e.getBoundingClientRect();if(r.width<1)return;out.push({t:(e.textContent||\"\").slice(0,30),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width)});});return JSON.stringify(out);}catch(e){return \"err:\"+e.message;}})()");
console.log("### 卡片里的元素");
try { JSON.parse(dump).forEach(x => console.log("  y=" + String(x.y).padStart(4) + " x=" + String(x.x).padStart(4) + " w=" + String(x.w).padStart(4) + "  " + JSON.stringify(x.t))); } catch(e) { console.log("  " + dump); }
console.log("\n抽屉开着: " + await ev("frame.contentWindow.document.getElementById(\"ulx-userpanel\").classList.contains(\"is-open\")"));
console.log("卡片状态: " + await ev("JSON.stringify((function(){var c=frame.contentWindow.document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return {y:Math.round(c.y),h:Math.round(c.height)};})())"));
const box = JSON.parse(await ev("JSON.stringify((function(){var f=document.getElementById(\"frame\");var r=f.getBoundingClientRect();return {x:r.x,y:r.y};})())"));
await grabWin("user-card-closed.png", Math.round(box.x), Math.round(box.y) + 442, 172, 64, 4);
ws.close();