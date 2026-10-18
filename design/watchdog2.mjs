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
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });

/* 关键：把之前所有注入脚本全部卸掉，否则会跨运行残留 */
const all = await send("Page.getScriptsToEvaluateOnNewDocument");
const ids = ((all.result && all.result.identifiers) || []);
for (const sid of ids) await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: sid });
console.log("已卸载残留注入脚本: " + ids.length + " 条");

const probe = "JSON.stringify((function(){var b=document.querySelectorAll(\".sidebar-btn\");var h=document.getElementById(\"ulx-mainpanelhdr\");var u=document.getElementById(\"ulx-userpanel\");return {btnX:b.length?Math.round(b[0].getBoundingClientRect().x):null,hdrVis:getComputedStyle(h).visibility,usrVis:getComputedStyle(u).visibility,titleOp:getComputedStyle(document.getElementById(\"ulx-mainpanel-title\")).opacity,rootCls:document.documentElement.className,rafNative:(window.requestAnimationFrame+\"\").indexOf(\"native code\")>=0};})())";

await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_c1=" + Date.now() });
await sleep(3500);
console.log("1 正常       : " + await ev(probe));

const inj = await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.requestAnimationFrame=function(){return 0;};" });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_c2=" + Date.now() });
await sleep(4200);
console.log("2 rAF 失效   : " + await ev(probe));

const injId = inj.result && inj.result.identifier;
if (injId) await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: injId });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_c3=" + Date.now() });
await sleep(3500);
console.log("3 恢复后正常 : " + await ev(probe));
ws.close();