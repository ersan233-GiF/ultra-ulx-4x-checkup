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
const grab = async (n, y, h) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x: 8, y, width: 610, height: h, scale: 1 } }); fs.writeFileSync(path.join(DIR, "shots", n), Buffer.from(s.result.data, "base64")); };
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 720, height: 620, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "ulx-vgui-original.html").replace(/\\/g, "/") + "?t=" + Date.now() });
await sleep(1500);
for (const t of ["地图", "设置", "封禁", "道具", "用户组"]) {
  await ev("(function(){var b=document.querySelectorAll(\".tab\");for(var i=0;i<b.length;i++)if(b[i].getAttribute(\"data-go\")===" + JSON.stringify(t) + ")b[i].click();return 1;})()");
  await sleep(350);
  const n = await ev("document.querySelectorAll(\".page.on .n\").length");
  console.log(t.padEnd(6) + " 显示节点 " + n);
  await grab("tab-" + t + ".png", 138, 424);
}
ws.close();