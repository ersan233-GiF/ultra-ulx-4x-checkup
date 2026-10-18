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
const grab = async (n, x, y, w, h, k) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: k } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable"); await sleep(600);
const box = JSON.parse(await ev("JSON.stringify((function(){var f=document.getElementById(\"frame\");var r=f.getBoundingClientRect();return {x:r.x,y:r.y};})())"));
/* 收起态卡片 */
console.log("卡片状态: " + await ev("(function(){var w=frame.contentWindow;var c=w.document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return JSON.stringify({y:Math.round(c.y),h:Math.round(c.height),open:w.document.getElementById(\"ulx-userpanel\").classList.contains(\"is-open\")});})()"));
await grab("final-card-closed.png", Math.round(box.x), Math.round(box.y) + 442, 172, 64, 5);
/* 展开 */
await ev("frame.contentWindow.document.getElementById(\"ulx-userpanel\").click()");
await sleep(900);
console.log("展开后: " + await ev("(function(){var w=frame.contentWindow;var c=w.document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return JSON.stringify({y:Math.round(c.y),h:Math.round(c.height)});})()"));
await grab("final-card-open.png", Math.round(box.x), Math.round(box.y) + 388, 172, 118, 5);
ws.close();