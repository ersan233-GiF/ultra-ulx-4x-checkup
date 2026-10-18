
import { open, IN, shotPanel, stub, unstub, ensurePage, waitSettled, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
await waitSettled(c);

console.log('== A2. 曲线真实取数：每次请求耗时 + 挂载到出图耗时（连测 3 次）==');
await c.ev(IN('if(!w.__origFetch){w.__origFetch=w.fetch;}w.__log=[];w.fetch=function(u,o){var t0=performance.now();return w.__origFetch(u,o).then(function(r){w.__log.push({u:String(u).slice(0,50),ms:Math.round(performance.now()-t0)});return r;});};return 1;'));
for (let k = 0; k < 3; k++) {
  await ensurePage(c, 'me'); await sleep(200);
  const t0 = Date.now();
  await ensurePage(c, 'curve');
  let found = -1;
  for (let i = 0; i < 60; i++) { const has = await c.ev(IN('return !!d.querySelector("#ulx-mainpanel-body svg.ulx-cv");')); if (has === true) { found = Date.now() - t0; break; } await sleep(250); }
  console.log('  第' + (k+1) + '次: 挂载->出图 =', found, 'ms');
}
console.log('  请求日志:', await c.ev(IN('return JSON.stringify(w.__log||[]);')));
console.log('  曲线状态:', await c.ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({svg:!!b.querySelector("svg.ulx-cv"),stat:(b.querySelector(".ulx-tl-count")||{}).textContent||"",loading:!!b.querySelector(".ulx-page-loading")});')));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-curve-1-normal.png')));
await c.ev(IN('w.fetch=w.__origFetch;return 1;'));

console.log('== G2. 权限拒绝（只有 player 被拒）==');
await c.ev(IN('w.fetch=function(u){var k=String(u).split("kind=")[1].split("&")[0];if(k==="player")return Promise.resolve({json:function(){return Promise.resolve({err:"没有权限（需要 ulx seealllogs）"});}});return Promise.resolve({json:function(){return Promise.resolve({count:1,players:[{sid:"S1",nick:"阿一"}]});}});};return 1;'));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(2000);
console.log(await c.ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({picker:b.querySelectorAll(".ulx-tl-sel[data-pd=picker]").length,empty:(b.querySelector(".ulx-page-empty")||{}).textContent||"",cards:b.querySelectorAll(".ulx-card").length,loading:!!b.querySelector(".ulx-page-loading")});')));
console.log('shot:', JSON.stringify(await shotPanel(c, 'rev-pd-3-denied.png')));

console.log('== F2. 在线名单为空 + PD_SID 为空（刷新 iframe 后）==');
await c.ev(IN('w.location.reload();return 1;'));
await sleep(4000); await waitSettled(c);
await c.ev(stub({ online: { count: 0, players: [] }, player: {} }));
await ensurePage(c, 'player'); await sleep(2000);
console.log(await c.ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({picker:[].map.call(b.querySelectorAll(".ulx-tl-sel[data-pd=picker] option"),function(o){return o.textContent;}).join("|"),empty:(b.querySelector(".ulx-page-empty")||{}).textContent||"",cards:b.querySelectorAll(".ulx-card").length});')));

console.log('== I2. 切人是否重新拉数据（数 fetch 次数）==');
await c.ev(stub({ online: { count: 2, players: [{ sid: 'S1', nick: '阿一' }, { sid: 'S2', nick: '阿二' }] }, player: { sid: 'S1', player: { sid: 'S1', total_sec: 60, total_join: 1, total_kills: 0, total_deaths: 0, total_cmds: 0 }, recentSessions: [{ joined_at: 1, seconds: 60 }], recentEvents: [] } }));
await ensurePage(c, 'online'); await sleep(200); await ensurePage(c, 'player'); await sleep(1800);
console.log('  hits before:', await c.ev(IN('return JSON.stringify(w.__hits||[]);')));
await c.ev(IN('var s=d.querySelector("#ulx-mainpanel-body .ulx-tl-sel[data-pd=picker]");s.value="S2";s.dispatchEvent(new w.Event("change"));return 1;'));
await sleep(1800);
console.log('  hits after :', await c.ev(IN('return JSON.stringify(w.__hits||[]);')));
await c.ev(unstub());
console.log('ERRORS:', JSON.stringify(c.errs.slice(0, 6)));
c.close();
