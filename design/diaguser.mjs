import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab = list.find(x => x.type === "page" && x.url.includes("preview"));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]); }
  if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) errs.push("console." + m.params.type + ": " + (m.params.args||[]).map(a=>a.value||a.description||"").join(" ").slice(0,120)); };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e, awaitPromise: false })).result.result.value;
await send("Page.enable"); await send("Runtime.enable");
await sleep(500);
console.log("typeof frame: " + await ev("typeof frame"));
console.log("frame 有 ULX_DATA: " + await ev("(function(){try{return !!(frame&&frame.contentWindow&&frame.contentWindow.ULX_DATA);}catch(e){return \"err:\"+e.message;}})()"));
console.log("直接 fetch /__player: " + await ev("fetch(\"/__player\",{cache:\"no-store\"}).then(function(r){return r.text();}).then(function(t){return t.slice(0,80);}).catch(function(e){return \"fetch 失败: \"+e.message;})") );
await sleep(1500);
console.log("再读一次: " + await ev("fetch(\"/__player\",{cache:\"no-store\"}).then(function(r){return r.text();}).then(function(t){return t.slice(0,80);}).catch(function(e){return \"fetch 失败: \"+e.message;})"));
console.log("手动调 push: " + await ev("(function(){try{ return typeof push; }catch(e){ return \"push 不在作用域（IIFE 内）\"; }})()"));
console.log("ERRORS: " + JSON.stringify(errs.slice(0, 6)));
ws.close();