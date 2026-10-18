import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const tab = list.find(x => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (e) => (await send("Runtime.evaluate", { returnByValue: true, expression: e })).result.result.value;
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_c=" + Date.now() });
await sleep(3400);
console.log("初始选中数: " + await ev("document.querySelectorAll(\".sidebar-btn.is-selected\").length") + "  面板 aria-hidden: " + await ev("(function(){var e=document.getElementById(\"ulx-subpanel\");return e?e.getAttribute(\"aria-hidden\"):\"无\";})()"));
for (const i of [0, 2, 5, 6]) {
  await ev("document.querySelectorAll(\".sidebar-btn\")[" + i + "].click()");
  await sleep(400);
  const sel = await ev("document.querySelectorAll(\".sidebar-btn.is-selected\").length");
  const idx = await ev("(function(){var a=document.querySelectorAll(\".sidebar-btn\");for(var k=0;k<a.length;k++)if(a[k].classList.contains(\"is-selected\"))return k;return -1;})()");
  const title = await ev("(document.querySelector(\".ulx-sp-title\")||{}).textContent || \"(空)\"")  ;
  console.log("  点 btn[" + i + "] -> 选中数 " + sel + ", 选中索引 " + idx + ", 面板标题 " + JSON.stringify(title));
}
/* 键盘 */
await ev("document.querySelectorAll(\".sidebar-btn\")[0].focus()");
await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
await sleep(400);
console.log("键盘 Enter 后: 选中数 " + await ev("document.querySelectorAll(\".sidebar-btn.is-selected\").length") + "  标题 " + JSON.stringify(await ev("(document.querySelector(\".ulx-sp-title\")||{}).textContent || \"(空)\"")));
/* reinject 幂等 */
await ev("ULX_INJECT.injectSidebarBtns()");
await sleep(300);
console.log("reinject 后: 按钮数 " + await ev("document.querySelectorAll(\".sidebar-btn\").length") + "  选中数 " + await ev("document.querySelectorAll(\".sidebar-btn.is-selected\").length") + "  面板开着 " + await ev("(typeof ULX_SUBPANEL!==\"undefined\" ? ULX_SUBPANEL.isOpen() : \"无\")"));
console.log("ERRORS: " + JSON.stringify(errs));
ws.close();