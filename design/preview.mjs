// preview.mjs — 渲染本地页面并截图（常驻 Edge + CDP）
// 用法: node preview.mjs <相对页面路径> <输出png> [宽] [高] [等待ms]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 9333;
const DIR = path.dirname(fileURLToPath(import.meta.url));  // 不能用 .pathname: 中文目录会被百分号编码
const [page = 'app/index.html', outName = 'shot.png', w = '1920', h = '1080', waitMs = '1200'] = process.argv.slice(2);
const W = +w, H = +h;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let list;
try {
  list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
} catch {
  console.error('EDGE_NOT_RUNNING');
  process.exit(2);
}
const target = list.find((t) => t.type === 'page');
if (!target) { console.error('NO_PAGE_TARGET'); process.exit(3); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws fail')); });
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((res) => {
  const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
});

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const fileUrl = 'file:///' + path.join(DIR, page).replace(/\\/g, '/');
await send('Page.navigate', { url: fileUrl });
await sleep(+waitMs);

// 收集页面内的 JS 错误
const errs = await send('Runtime.evaluate', {
  expression: 'JSON.stringify(window.__ulxErrors || [])', returnByValue: true,
});

const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
const outPath = path.join(DIR, 'shots', outName);
fs.writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));

const probe = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({iw:innerWidth,ih:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,err:(window.__ulxErrors||[]).length})',
  returnByValue: true,
});
console.log(JSON.stringify({ out: outPath, size: W + 'x' + H, page: probe.result.result.value }));
ws.close();
