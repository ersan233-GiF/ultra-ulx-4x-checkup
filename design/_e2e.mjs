import fs from 'node:fs';
import path from 'node:path';
const DIR = String.raw`D:\程序\harness远程\ultra-ulx-4x-体检\design`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const tab = list.find(x => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r => { ws.onopen = r; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
const grab = async (n) => { const s = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "http://127.0.0.1:18877/app/index.html" });
await sleep(4200); errs.length = 0;
await ev("(function(){var b=document.querySelector('.sidebar-btn[data-module=logs]');if(b&&!b.classList.contains('is-selected'))b.click();})()");
await sleep(900);
const pages = ["online", "timeline", "curve", "me", "player"];
for (const p of pages) {
  await ev("(function(){var b=document.querySelector('#ulx-sp-body .ulx-nav-item[data-page=" + p + "]');if(b)b.click();})()");
  await sleep(p === "player" ? 2600 : 1400);
  const probe = await ev("JSON.stringify((function(){var b=document.getElementById('ulx-mainpanel-body');var svg=b.querySelector('svg');var out={page:'" + p + "',text:b.textContent.replace(/\\s+/g,' ').trim().slice(0,110),rows:b.querySelectorAll('.ulx-tbl-row:not(.is-head)').length,cards:b.querySelectorAll('.ulx-card').length,sels:b.querySelectorAll('.ulx-tl-sel').length,svg:svg?svg.querySelectorAll('path,line,rect').length:0,stale:b.textContent.indexOf('缓存')>=0,denied:b.textContent.indexOf('权限')>=0};return out;})())");
  console.log(probe);
  await grab("e2e-" + p + ".png");
}
console.log("ERRORS: " + JSON.stringify(errs.slice(0, 3)));
ws.close();