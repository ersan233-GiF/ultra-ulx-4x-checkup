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
const evp = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) return "抛错: " + String((r.result.exceptionDetails.exception||{}).description||"").split("\n")[0];
  return r.result.result.value;
};
await send("Page.enable"); await send("Runtime.enable");

/* 手动跑一遍 push 的等价逻辑，每步都报 */
const step = "fetch(\"/__player\",{cache:\"no-store\"}).then(function(r){return r.json();}).then(function(d){var f=document.getElementById(\"frame\");var w=f.contentWindow;if(!w.ULX_DATA) return \"如果 ULX_DATA 不存在\";w.ULX_DATA.setPlayer({name:d.name,steamid:d.steamid,steamid64:d.steamid64,avatar:\"/__avatar?v=\"+d.steamid64});w.ULX_DATA.setServer({name:d.serverName,players:d.players,map:d.map});w.ULX_DATA.setPing(d.ping);return JSON.stringify({name:d.name,inDom:w.document.getElementById(\"usr-val-1\").textContent,hasImg:w.document.getElementById(\"ulx-avatar\").classList.contains(\"has-img\")});}).catch(function(e){return \"fetch 失败: \"+e.message;});";
console.log("手动注入结果: " + await evp(step));
await sleep(2500);
console.log("注入后 DOM: " + await evp("(function(){var w=document.getElementById(\"frame\").contentWindow;return JSON.stringify({name:w.document.getElementById(\"usr-val-1\").textContent,sid:w.document.getElementById(\"usr-val-2\").textContent,img:w.document.getElementById(\"ulx-avatar\").classList.contains(\"has-img\"),srv:w.document.getElementById(\"btm-srv-val\").textContent,ping:w.document.getElementById(\"ulx-btm-ping\").textContent});})()"));
console.log("定时器是否在跑: " + await evp("(function(){return document.documentElement.innerHTML.indexOf(\"setInterval(push, 3000)\")>=0;})()"));
ws.close();