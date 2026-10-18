
import { open, IN, shotPanel, stub, failFetch, unstub, getHits, ensurePage, waitSettled, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
console.log('settled:', await waitSettled(c));
const MEASURE = IN([
  'var b=d.getElementById("ulx-mainpanel-body");',
  'var s=b.querySelector("svg.ulx-cv");',
  'var pk=s?s.querySelector(".ulx-cv-line.is-peak"):null;',
  'var ticks=s?[].map.call(s.querySelectorAll("text.ulx-cv-tick"),function(t){var r=t.getBoundingClientRect();return {txt:t.textContent,l:Math.round(r.left),r:Math.round(r.right),y:Math.round(r.top)};}):[];',
  'var pr=pk?pk.getBoundingClientRect():null;',
  'var sr=s?s.getBoundingClientRect():null;',
  'return JSON.stringify({page:(w.ULX_PAGES&&w.ULX_PAGES.current())||null,svg:!!s,lines:s?s.querySelectorAll(".ulx-cv-line").length:0,marks:s?s.querySelectorAll("circle,rect").length:0,',
  ' ticks:ticks, pathBox:pr?[Math.round(pr.x),Math.round(pr.y),Math.round(pr.width),Math.round(pr.height)]:null,',
  ' svgWH:sr?[Math.round(sr.width),Math.round(sr.height)]:null,',
  ' dLen:pk?(pk.getAttribute("d")||"").length:0, dHead:pk?(pk.getAttribute("d")||"").slice(0,50):"",',
  ' stat:(b.querySelector(".ulx-tl-count")||{}).textContent||"", sels:b.querySelectorAll(".ulx-tl-sel").length,',
  ' legend:b.querySelectorAll(".ulx-cv-lg").length, empty:(b.querySelector(".ulx-page-empty")||{}).textContent||"", kids:b.childElementCount});'
].join(''));

console.log('== 1. 真实数据（服务端缓存 24 点）==');
console.log(await c.ev(MEASURE));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-1-normal.png')));

console.log('== 2. 只有一个数据点 ==');
await c.ev(stub({ curve: { hours: 24, bucket: 3600, points: [{ t: 1790814588, peak: 7, avg: 3 }] } }));
console.log('switch:', JSON.stringify(await ensurePage(c, 'me')), JSON.stringify(await ensurePage(c, 'curve')));
await sleep(700);
console.log(await c.ev(MEASURE));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-2-onepoint.png')));

console.log('== 3. 全是 0 ==');
await c.ev(stub({ curve: { hours: 24, bucket: 3600, points: [{t:1790800000,peak:0,avg:0},{t:1790803600,peak:0,avg:0},{t:1790807200,peak:0,avg:0}] } }));
await ensurePage(c, 'me'); await ensurePage(c, 'curve'); await sleep(700);
console.log(await c.ev(MEASURE));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-3-zeros.png')));

console.log('== 4. 720 个点 ==');
const many = []; for (let i = 0; i < 720; i++) many.push({ t: 1790731788 + i * 120, peak: 3 + Math.round(4 * Math.abs(Math.sin(i / 7))), avg: 1 + Math.abs(Math.cos(i / 5)) });
await c.ev(stub({ curve: { hours: 24, bucket: 120, points: many } }));
await ensurePage(c, 'me'); await ensurePage(c, 'curve'); await sleep(1200);
console.log(await c.ev(MEASURE));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-4-720.png')));

console.log('== 5. 空数组 ==');
await c.ev(stub({ curve: { hours: 24, bucket: 3600, points: [] } }));
await ensurePage(c, 'me'); await ensurePage(c, 'curve'); await sleep(700);
console.log(await c.ev(MEASURE));

console.log('== 6. fetch 网络层失败 ==');
await c.ev(failFetch());
await ensurePage(c, 'me'); await ensurePage(c, 'curve'); await sleep(700);
console.log(await c.ev(MEASURE));

console.log('== 7. 极窄容器 200px ==');
await c.ev(unstub());
await ensurePage(c, 'me'); await ensurePage(c, 'curve'); await sleep(1800);
await c.ev(IN('d.querySelector(".ulx-cv-box").style.width="200px";return 1;'));
await sleep(400);
console.log(await c.ev(MEASURE));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-7-narrow.png')));
await c.ev(IN('d.querySelector(".ulx-cv-box").style.width="";return 1;'));
console.log('ERRORS:', JSON.stringify(c.errs.slice(0, 6)));
c.close();
