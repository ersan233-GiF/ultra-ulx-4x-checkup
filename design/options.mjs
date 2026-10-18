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
const grab = async (n, y, h) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x: 4, y: y, width: 170, height: h, scale: 4 } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });

async function load() {
  await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_o=" + Date.now() });
  await sleep(3300);
  const b = JSON.parse(await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+25};})())"));
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: b.x, y: b.y, button: "left", clickCount: 1, buttons: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b.x, y: b.y, button: "left", clickCount: 1, buttons: 0 });
  await sleep(800);
}

/* A 现状：把手 50 + 抽屉 52 = 102，顶边 399 */
await load();
await grab("opt-A.png", 394, 112);
console.log("A 卡片 " + await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return [Math.round(r.y),Math.round(r.height)];})())"));

/* B 时长并入把手：把手 52（3 行文字 42 + 10）+ 抽屉 32（按钮行 22 + 10）= 84，顶边 417 */
await load();
await ev("(function(){var t=document.querySelector(\".ulx-ue-time\");var m=document.getElementById(\"ulx-user-meta\");m.appendChild(t.querySelector(\".ulx-um-time-lbl\"));m.appendChild(t.querySelector(\".ulx-um-time-val\"));t.remove();document.documentElement.style.setProperty(\"--user-expand-h\",\"32px\");var h=document.getElementById(\"ulx-user-main\");h.style.height=\"52px\";var c=document.getElementById(\"ulx-userpanel\");c.style.height=\"84px\";c.style.top=\"417px\";})()");
await sleep(900);
await grab("opt-B.png", 412, 96);
console.log("B 卡片 " + await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return [Math.round(r.y),Math.round(r.height)];})())"));

/* C 时长行移到按钮之上：高度不变 102 */
await load();
await ev("(function(){var ex=document.getElementById(\"ulx-user-expand\");var t=document.querySelector(\".ulx-ue-time\");ex.insertBefore(t,ex.firstChild);})()");
await sleep(600);
await grab("opt-C.png", 394, 112);
console.log("C 卡片 " + await ev("JSON.stringify((function(){var r=document.getElementById(\"ulx-userpanel\").getBoundingClientRect();return [Math.round(r.y),Math.round(r.height)];})())"));
ws.close();