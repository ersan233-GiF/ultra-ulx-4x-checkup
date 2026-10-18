
import fs from 'node:fs';
import path from 'node:path';
const DIR = process.argv[2];
const SHOTS = path.join(DIR, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab = list.find(x => x.type === "page" && x.url.includes("preview"));
if (!tab) { console.log("NO PREVIEW TAB: " + JSON.stringify(list.map(t=>t.url))); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]); }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") { errs.push("console.error: " + JSON.stringify(m.params.args.map(a=>a.value||a.description)).slice(0,120)); } };
const send = (me, p) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p || {} })); });
const raw = async (expr) => { const r = await send("Runtime.evaluate", { returnByValue: true, expression: expr, awaitPromise: true }); if (r.result && r.result.exceptionDetails) return "EXC:" + JSON.stringify(r.result.exceptionDetails.text); return r.result.result.value; };
const ev = async (expr) => { const v = await raw(expr); return typeof v === "string" ? v : JSON.stringify(v); };
const shot = async (n, x, y, w, h) => { const s = await send("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: 1 } }); fs.writeFileSync(path.join(SHOTS, n), Buffer.from(s.result.data, "base64")); return n; };
// W() = iframe window accessor
const W = 'document.getElementById("frame").contentWindow';
const IN = (body) => '(function(){var w=' + W + ';if(!w)return "NOFRAME";var d;try{d=w.document}catch(e){return "XORIGIN"};' + body + '})()';
await send("Page.enable"); await send("Runtime.enable");
await send("Page.reload", { ignoreCache: true });
for (let i = 0; i < 40; i++) { await sleep(500); const v = await raw(IN('return d.querySelector(".sidebar-btn[data-module=logs]")?1:0')); if (v === 1) break; }
await sleep(1500); errs.length = 0;
const nav = async (page) => {
  await raw(IN('var b=d.querySelector(".sidebar-btn[data-module=logs]");if(b&&!b.classList.contains("is-selected"))b.click();return 1'));
  await sleep(700);
  await raw(IN('var b=d.querySelector("#ulx-sp-body .ulx-nav-item[data-page=' + JSON.stringify(page) + ']");if(b)b.click();return 1'));
  await sleep(2200);
};
const box = JSON.parse(await raw('(function(){var f=document.getElementById("frame");var r=f.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y})})()'));
const shotMain = (n) => shot(n, Math.round(box.x) + 174, Math.round(box.y) + 38, 784, 464);

const R = {};
// ---------- 真实曲线 ----------
await nav("curve");
R.realCurve = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");var s=b.querySelector("svg.ulx-cv");var pk=b.querySelector("path.is-peak");return JSON.stringify({sels:b.querySelectorAll(".ulx-tl-sel").length,hasSvg:!!s,ticks:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}),peakD:pk?pk.getAttribute("d").slice(0,60):null,nPts:pk?pk.getAttribute("d").split("L").length:0,peakLen:pk?Math.round(pk.getTotalLength()):null,stat:b.querySelector(".ulx-tl-count").textContent,legend:b.querySelectorAll(".ulx-cv-lg").length})'));
R.realCurveSel = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify(Array.prototype.map.call(b.querySelectorAll("select"),function(s){return s.getAttribute("data-cv")+":"+s.options.length+":sel="+s.options[s.selectedIndex].text}))'));
await shotMain("rev-curve-real.png");

// ---------- stub 装置 ----------
const STUB = IN('w.__STUB=null;w.__REQ=[];w.fetch=function(u,o){w.__REQ.push(String(u));var u2=String(u);var k=u2.indexOf("kind=curve")>=0?"curve":(u2.indexOf("kind=player")>=0?"player":(u2.indexOf("kind=online")>=0?"online":"other"));var s=w.__STUB||{};var body=(s[k]===undefined?{err:"nostub"}:s[k]);return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(body)},text:function(){return Promise.resolve(JSON.stringify(body))}})};return "stubbed"');
R.stub = await ev(STUB);
const setStub = async (obj) => ev(IN('w.__STUB=' + JSON.stringify(obj) + ';return 1'));
const repull = async () => { await raw(IN('var s=d.querySelector(".ulx-tl-sel[data-cv=bucket]");s.value=s.value;s.dispatchEvent(new w.Event("change"));return 1')); };
const repullPd = async (sid) => { await raw(IN('var s=d.querySelector(".ulx-tl-sel[data-pd=picker]");if(s){s.value=' + JSON.stringify(sid || "") + ';s.dispatchEvent(new w.Event("change"))}return 1')); await sleep(1200); };

// S1 单点
await setStub({ curve: { points: [{ t: 1790814588, peak: 7, avg: 3 }] } });
await repull(); await sleep(900);
R.onePoint = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");var s=b.querySelector("svg.ulx-cv");var pk=b.querySelector("path.is-peak");return JSON.stringify({hasSvg:!!s,peakLen:pk?Math.round(pk.getTotalLength()):null,dAttr:pk?pk.getAttribute("d"):null,stat:b.querySelector(".ulx-tl-count").textContent,ticks:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent})})'));
await shotMain("rev-curve-onepoint.png");

// S2 全 0
await setStub({ curve: { points: Array.from({ length: 24 }, (_, i) => ({ t: 1790814588 - i * 3600, peak: 0, avg: 0 })) } });
await repull(); await sleep(900);
R.allZero = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");var pk=b.querySelector("path.is-peak");return JSON.stringify({ticks:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}),peakLen:pk?Math.round(pk.getTotalLength()):null,stat:b.querySelector(".ulx-tl-count").textContent})'));
await shotMain("rev-curve-allzero.png");

// S3 720 点
await setStub({ curve: { points: Array.from({ length: 720 }, (_, i) => ({ t: 1790814588 - i * 600, peak: 20 + (i % 7), avg: 8 + (i % 5) })) } });
await repull(); await sleep(1200);
R.pts720 = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");var pk=b.querySelector("path.is-peak");var s=b.querySelector("svg.ulx-cv");var r=s?s.getBoundingClientRect():null;var xs=pk.getAttribute("d").split("L").map(function(q){return parseFloat(q.trim().split(" ")[0])});return JSON.stringify({nPts:xs.length,x0:xs[0],x1:xs[1],dx:+(xs[1]-xs[0]).toFixed(3),renderW:r?Math.round(r.width):null,svgH:r?Math.round(r.height):null,peakLen:Math.round(pk.getTotalLength())})'));
await shotMain("rev-curve-720.png");

// S4 空 points / S5 拒绝
await setStub({ curve: { points: [] } });
await repull(); await sleep(900);
R.empty = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({hasSvg:!!b.querySelector("svg.ulx-cv"),txt:b.textContent.replace(/\s+/g," ").slice(0,90)})'));
await setStub({ curve: { err: "no_perm", need: "ulx seelogs" } });
await repull(); await sleep(900);
R.denied = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({hasSvg:!!b.querySelector("svg.ulx-cv"),txt:b.textContent.replace(/\s+/g," ").slice(0,90)})'));
R.cvReqs = await ev(IN('return JSON.stringify(w.__REQ.slice(-4))'));

// ---------- 玩家详情 ----------
await raw(IN('w.__STUB=null;w.__REQ=[];return 1'));
await nav("player");
R.realPd = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");var s=b.querySelector("svg.ulx-pd-bars");return JSON.stringify({picker:b.querySelectorAll(".ulx-tl-sel[data-pd=picker]").length,opts:b.querySelector(".ulx-tl-sel[data-pd=picker]")?b.querySelector(".ulx-tl-sel[data-pd=picker]").options.length:0,cards:b.querySelectorAll(".ulx-card").length,cardLabels:Array.prototype.map.call(b.querySelectorAll(".ulx-card-k"),function(x){return x.textContent}),bars:s?s.querySelectorAll("rect.ulx-pd-bar").length:0,rows:b.querySelectorAll(".ulx-tbl-row").length,meta:b.querySelectorAll(".ulx-meta-row").length,sect:Array.prototype.map.call(b.querySelectorAll(".ulx-sec-title"),function(x){return x.textContent})})'));
R.realPdReq = await ev(IN('return JSON.stringify(w.__REQ||[])'));
await shotMain("rev-pd-real.png");

// P4 50 条流水 -> 渲染多少行
await setStub({ online: { count: 1, players: [{ sid: "76561198866528219", nick: "b春树" }] },
  player: { player: { sid: "76561198866528219", first_seen: 1790036988, last_seen: 1790814588, total_sec: 34200, total_join: 9, total_kills: 21, total_deaths: 7, total_cmds: 88 },
    recentSessions: Array.from({ length: 20 }, (_, i) => ({ joined_at: 1790000000 + i * 1000, seconds: 600 + i * 60 })),
    recentEvents: Array.from({ length: 50 }, (_, i) => ({ ts: 1790814588 - i * 60, evt: "kill", actor_n: "P" + i, target_n: "T" + i, detail: "weapon_physcannon" })) } });
await nav("curve"); await nav("player"); await sleep(1500);
R.pd50 = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({rows:b.querySelectorAll(".ulx-tbl-row").length,cards:b.querySelectorAll(".ulx-card").length,bars:b.querySelectorAll("rect.ulx-pd-bar").length,txt:b.textContent.replace(/\s+/g," ").slice(0,60)})'));
await shotMain("rev-pd-50events.png");

// P5 切人是否重拉 + 竞态面
await raw(IN('w.__REQ=[];return 1'));
await ev(IN('var s=d.querySelector(".ulx-tl-sel[data-pd=picker]");if(!s)return "nopicker";s.value="76561198866528219";s.dispatchEvent(new w.Event("change"));return "picked"'));
await sleep(1500);
R.pdSwitch = await ev(IN('return JSON.stringify({reqs:(w.__REQ||[]).map(function(u){return String(u).replace("http://127.0.0.1:18878","").replace("/__stats?","")})})'));

// P6 sid 不存在
await setStub({ online: { count: 1, players: [{ sid: "999", nick: "ghost" }] }, player: { player: {}, recentSessions: [], recentEvents: [] } });
await nav("curve"); await nav("player"); await sleep(1500);
R.pdNotFound = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({txt:b.textContent.replace(/\s+/g," ").slice(0,80),cards:b.querySelectorAll(".ulx-card").length})'));

// P7 无权限
await setStub({ online: { err: "no_perm", need: "ulx seelogs" }, player: { err: "no_perm", need: "ulx seealllogs" } });
await nav("curve"); await nav("player"); await sleep(1500);
R.pdDenied = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({txt:b.textContent.replace(/\s+/g," ").slice(0,90),opts:b.querySelector(".ulx-tl-sel[data-pd=picker]")?b.querySelector(".ulx-tl-sel[data-pd=picker]").options.length:0})'));
await shotMain("rev-pd-denied.png");

// P8 空会话 0 条 + 在线名单空
await setStub({ online: { count: 0, players: [] }, player: { player: {}, recentSessions: [], recentEvents: [] } });
await nav("curve"); await nav("player"); await sleep(1500);
R.pdEmpty = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({txt:b.textContent.replace(/\s+/g," ").slice(0,110)})'));
await shotMain("rev-pd-empty.png");

// P9 会话 0 条但玩家存在
await setStub({ online: { count: 1, players: [{ sid: "76561198866528219", nick: "b春树" }] }, player: { player: { sid: "76561198866528219", first_seen: 1790036988, last_seen: 1790814588, total_sec: 0, total_join: 0, total_kills: 0, total_deaths: 0, total_cmds: 0 }, recentSessions: [], recentEvents: [] } });
await nav("curve"); await nav("player"); await sleep(1500);
R.pdZeroSess = await ev(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({hasSvgBars:!!b.querySelector("svg.ulx-pd-bars"),cards:b.querySelectorAll(".ulx-card").length,txt:b.textContent.replace(/\s+/g," ").slice(0,120)})'));
await shotMain("rev-pd-zerosess.png");

R.errs = errs.slice(0, 8);
console.log(JSON.stringify(R, null, 1));
ws.close();
