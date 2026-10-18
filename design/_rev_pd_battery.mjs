
import { open, IN, shotPanel, stub, failFetch, unstub, getHits, ensurePage, waitSettled, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
await waitSettled(c);

const M = IN([
  'var b=d.getElementById("ulx-mainpanel-body");',
  'var s=b.querySelector("svg.ulx-pd-bars");',
  'var rects=s?[].map.call(s.querySelectorAll("rect.ulx-pd-bar"),function(r){var bb=r.getBoundingClientRect();var d0=r.getAttribute("d");return {x:r.getAttribute("x"),h:r.getAttribute("height"),w:Math.round(bb.width),hh:Math.round(bb.height)};}):[];',
  'return JSON.stringify({page:(w.ULX_PAGES&&w.ULX_PAGES.current())||null,',
  ' picker:(b.querySelector(".ulx-tl-sel[data-pd=picker]")||{}).options?[].map.call(b.querySelector(".ulx-tl-sel[data-pd=picker]").options,function(o){return o.value+"="+o.textContent;}).join(" | "):"none",',
  ' cards:b.querySelectorAll(".ulx-card").length,',
  ' cardTxt:[].map.call(b.querySelectorAll(".ulx-card"),function(x){return x.textContent;}).join(" / "),',
  ' meta:[].map.call(b.querySelectorAll(".ulx-meta-row"),function(x){return x.textContent;}).join(" / "),',
  ' bars:s?s.querySelectorAll("rect.ulx-pd-bar").length:0, bar0:rects[0]||null, barLast:rects[rects.length-1]||null,',
  ' rows:b.querySelectorAll(".ulx-tbl-row:not(.is-head)").length,',
  ' secTitles:[].map.call(b.querySelectorAll(".ulx-sec-title"),function(x){return x.textContent;}).join(" / "),',
  ' empty:(b.querySelector(".ulx-page-empty")||{}).textContent||"", loading:!!b.querySelector(".ulx-page-loading"), kids:b.childElementCount});'
].join(''));

/* A. 真实数据（走服务器缓存）——顺带量一次「挂载到出图」的耗时 */
console.log('== A. 曲线：真实数据 + 出图耗时 ==');
await ensurePage(c, 'me'); await sleep(200);
const t0 = Date.now();
await ensurePage(c, 'curve');
let ms = -1;
for (let i = 0; i < 40; i++) { const has = await c.ev(IN('return !!d.querySelector("#ulx-mainpanel-body svg.ulx-cv");')); if (has === true) { ms = Date.now() - t0; break; } await sleep(250); }
console.log('挂载 -> SVG 出现:', ms, 'ms');
console.log(await c.ev(M.replace('ulx-pd-bars', 'ulx-cv').replace(/pd-bar/g, 'cv-line')));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-1-normal.png')));

/* B. 玩家详情：真实数据 */
console.log('== B. 玩家详情：真实数据 ==');
await ensurePage(c, 'player'); await sleep(2500);
console.log(await c.ev(M));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-pd-1-normal.png')));

const PD = { sid: '76561198000000001', player: { sid: '76561198000000001', first_seen: 1790800000, last_seen: 1790810000, total_sec: 5400, total_join: 7, total_kills: 12, total_deaths: 3, total_cmds: 44 }, sessions: 7, recentSessions: [], recentEvents: [] };
const PL = { count: 1, players: [{ sid: '76561198000000001', nick: 'Tester' }] };

console.log('== C. 会话 0 条 ==');
await c.ev(stub({ online: PL, player: PD }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log(await c.ev(M));

console.log('== D. 流水 50 条（方案要求 50）==');
const evs = []; for (let i = 0; i < 50; i++) evs.push({ ts: 1790810000 - i * 60, evt: 'kill', actor_n: 'Tester', target_n: 'V' + i, detail: '{"weapon":"weapon_pistol"}' });
const PD50 = Object.assign({}, PD, { recentEvents: evs, recentSessions: [{ joined_at: 1790800000, seconds: 1800 }, { joined_at: 1790805000, seconds: 3600 }] });
await c.ev(stub({ online: PL, player: PD50 }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log(await c.ev(M));

console.log('== E. sid 不存在（player 返回空对象）==');
await c.ev(stub({ online: PL, player: {} }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log(await c.ev(M));

console.log('== F. 在线名单为空（没人可看）==');
await c.ev(stub({ online: { count: 0, players: [] }, player: {} }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log(await c.ev(M));

console.log('== G. 权限拒绝（服务端 err 含「权限」）==');
await c.ev(IN('if(!w.__origFetch){w.__origFetch=w.fetch;}w.__hits=[];w.fetch=function(u){w.__hits.push(String(u));var k=String(u).split("kind=")[1]||"";k=k.split("&")[0];var m={online:' + JSON.stringify(JSON.stringify(PL)) + ',player:"DENIED"};m=JSON.parse(m);if(m[k]==="DENIED")return Promise.resolve({json:function(){return Promise.resolve({err:"没有权限（需要 ulx seealllogs）"});}});return Promise.resolve({json:function(){return Promise.resolve(m[k]);}});};return 1;'));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log(await c.ev(M));

console.log('== H. 网络层失败 ==');
await c.ev(failFetch());
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1800);
console.log(await c.ev(M));

console.log('== I. 切人会不会重新拉数据 ==');
await c.ev(stub({ online: { count: 2, players: [{ sid: 'S1', nick: '阿一' }, { sid: 'S2', nick: '阿二' }] }, player: PD50 }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log('hits before switch:', await getHits());
await c.ev(IN('var s=d.querySelector("#ulx-mainpanel-body .ulx-tl-sel[data-pd=picker]");s.value="S2";s.dispatchEvent(new w.Event("change"));return s.value;'));
await sleep(1500);
console.log('hits after switch:', await getHits());
console.log(await c.ev(M));

console.log('== J. 柱状图顺序：13 次会话（老->新 时间戳升序）==');
const sess = []; for (let i = 0; i < 13; i++) sess.push({ joined_at: 1790700000 + i * 86400, seconds: (i + 1) * 600 });
const PD13 = Object.assign({}, PD, { recentSessions: sess });
await c.ev(stub({ online: PL, player: PD13 }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1500);
console.log(await c.ev(M));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-pd-4-bars13.png')));
await c.ev(unstub());
console.log('ERRORS:', JSON.stringify(c.errs.slice(0, 6)));
c.close();
