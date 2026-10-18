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
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
const grab = async (n, x, y, w, h, k) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: k } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
/* 整页重载 —— 把之前探针留下的 fetch stub 清干净 */
await send("Page.reload", { ignoreCache: true }); await sleep(11000); errs.length = 0;
console.log("fetch 是原生的吗: " + await ev("(function(){var w=(function(){try{return document.getElementById(\"frame\").contentWindow;}catch(e){return null;}})();return (function(){return String(w.fetch.toString().indexOf(\"[native code]\") >= 0);})();})()"));
await ev("(function(){var w=(function(){try{return document.getElementById(\"frame\").contentWindow;}catch(e){return null;}})();return (function(){var b=w.document.querySelector(\".sidebar-btn[data-module=logs]\");if(b&&!b.classList.contains(\"is-selected\"))b.click();return 1;})();})()"); await sleep(900);
await ev("(function(){var w=(function(){try{return document.getElementById(\"frame\").contentWindow;}catch(e){return null;}})();return (function(){var b=w.document.querySelector(\"#ulx-sp-body .ulx-nav-item[data-page=player]\");if(b)b.click();return 1;})();})()"); await sleep(3200);
console.log("玩家详情: " + await ev("(function(){var w=(function(){try{return document.getElementById(\"frame\").contentWindow;}catch(e){return null;}})();return (function(){var b=w.document.getElementById(\"ulx-mainpanel-body\");var s=b.querySelector(\".ulx-tl-sel\");return JSON.stringify({pickerOpts:s?s.options.length:0,cards:b.querySelectorAll(\".ulx-card\").length,bars:b.querySelectorAll(\"rect.ulx-pd-bar\").length,ticks:b.querySelectorAll(\".ulx-cv-tick\").length,head:b.querySelectorAll(\".ulx-tbl-row.is-head\").length,rows:b.querySelectorAll(\".ulx-tbl-row:not(.is-head)\").length});})();})()"));
const box = JSON.parse(await ev("(function(){var f=document.getElementById(\"frame\");var r=f.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y});})()"));
await grab("p4-player-v2.png", Math.round(box.x) + 174, Math.round(box.y) + 38, 784, 464, 1);
/* 曲线：先看真实缓存数据 */
await ev("(function(){var w=(function(){try{return document.getElementById(\"frame\").contentWindow;}catch(e){return null;}})();return (function(){var b=w.document.querySelector(\"#ulx-sp-body .ulx-nav-item[data-page=curve]\");if(b)b.click();return 1;})();})()"); await sleep(2000);
console.log("曲线(缓存): " + await ev("(function(){var w=(function(){try{return document.getElementById(\"frame\").contentWindow;}catch(e){return null;}})();return (function(){var b=w.document.getElementById(\"ulx-mainpanel-body\");return JSON.stringify({ticks:[].map.call(b.querySelectorAll(\".ulx-cv-tick\"),function(t){return t.textContent;}),stat:(b.querySelector(\".ulx-tl-count\")||{}).textContent||\"\"});})();})()"));
await grab("p4-curve-v2.png", Math.round(box.x) + 174, Math.round(box.y) + 38, 784, 464, 1);
console.log("ERRORS: " + JSON.stringify(errs.slice(0,4)));
ws.close();