
import { open, IN, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
// 在父页面装 iframe load 计数器（父页面不重载，计数能跨 iframe 重载存活）
await c.ev('window.__loads=0;document.getElementById("frame").addEventListener("load",function(){window.__loads++;window.__lastLoad=Date.now();});"ok"');
const t0 = Date.now();
const stamps = [];
for (let i = 0; i < 20; i++) {
  const s = await (await fetch('http://127.0.0.1:18877/__stamp', { cache: 'no-store' })).text();
  stamps.push(s);
  await sleep(1000);
}
const uniq = [...new Set(stamps)];
console.log('20 秒内 /__stamp 出现过的值:', uniQ(uniq));
function uniQ(a){return a;}
console.log('iframe load 次数:', await c.ev('window.__loads'));
console.log('最后 load 距现在 ms:', await c.ev('Date.now()-(window.__lastLoad||0)'));
console.log('当前 iframe src:', await c.ev('document.getElementById("frame").src'));
c.close();
