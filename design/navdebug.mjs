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
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_r=" + Date.now() });
await sleep(3400);
const st = "JSON.stringify((function(){var a=document.querySelectorAll(\".sidebar-btn\");var s=document.querySelectorAll(\".sidebar-btn.is-selected\");return {n:a.length,sel:s.length,idx:[].indexOf.call(a,s[0]),open:ULX_SUBPANEL.isOpen(),mpW:Math.round(document.getElementById(\"ulx-mainpanel\").getBoundingClientRect().width)};})())";
console.log("初始          " + await ev(st));
/* 复刻二级面板测试：点 btn[1] 两次 */
const b1 = JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelectorAll(\".sidebar-btn\")[1].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})())"));
for (const k of [1,2]) {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: b1.x, y: b1.y, button: "left", clickCount: 1, buttons: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b1.x, y: b1.y, button: "left", clickCount: 1, buttons: 0 });
  await sleep(700);
  console.log("点 btn[1] 第" + k + "次 " + await ev(st));
}
/* 再复刻导航循环 */
for (const bi of [0,1,2,3,4,5,6]) {
  await ev("document.querySelectorAll(\".sidebar-btn\")[" + bi + "].click()");
  await sleep(320);
  console.log("  click(" + bi + ") -> " + await ev(st));
}
ws.close();