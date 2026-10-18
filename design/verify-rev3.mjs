
import fs from 'node:fs'; import path from 'node:path';
const DIR=process.argv[2]; const SHOTS=path.join(DIR,'shots'); fs.mkdirSync(SHOTS,{recursive:true});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const list=await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab=list.find(x=>x.type==="page"&&x.url.includes("preview"));
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>{ws.onopen=r});
let id=0;const pend=new Map();const errs=[];
ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==="Runtime.exceptionThrown"){const d=m.params.exceptionDetails;errs.push(((d.exception&&d.exception.description)||d.text||"?").split("\n")[0])}};
const send=(me,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:me,params:p||{}}))});
const raw=async(e)=>{const r=await send("Runtime.evaluate",{returnByValue:true,expression:e,awaitPromise:true});if(r.result&&r.result.exceptionDetails)return "EXC:"+String(r.result.exceptionDetails.text);return r.result.result.value};
const IN=(body)=>'(function(){var w=document.getElementById("frame").contentWindow;if(!w)return "NOFRAME";var d;try{d=w.document}catch(e){return "X"}'+body+'})()';
const shot=async(n,x,y,ww,h)=>{const s=await send("Page.captureScreenshot",{format:"png",clip:{x,y,width:ww,height:h,scale:1}});fs.writeFileSync(path.join(SHOTS,n),Buffer.from(s.result.data,"base64"));return n};
await send("Page.enable");await send("Runtime.enable");
await send("Page.reload",{ignoreCache:true});
for(let i=0;i<50;i++){await sleep(500);if(await raw(IN('return d.querySelector(".sidebar-btn[data-module=logs]")?1:0'))===1)break}
await sleep(1500);errs.length=0;
const open=async()=>{for(let i=0;i<8;i++){if(await raw(IN('var x=d.getElementById("ulx-sp-body");return x&&x.children.length?1:0'))===1)return 1;await raw(IN('var b=d.querySelector(".sidebar-btn[data-module=logs]");if(b)b.click();return 1'));await sleep(800)}return 0};
const go=async(pg,readySel)=>{await open();await raw(IN('var e=d.querySelector("#ulx-sp-body [data-page='+JSON.stringify(pg)+']");if(e)e.click();return 1'));
  for(let i=0;i<40;i++){await sleep(500);const v=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");return b&&b.querySelector('+JSON.stringify(readySel)+')?1:0'));if(v===1)return i*0.5}return -1};
const box=JSON.parse(await raw('(function(){var f=document.getElementById("frame");var r=f.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y})})()'));
const shotMain=(n)=>shot(n,Math.round(box.x)+174,Math.round(box.y)+38,784,464);
const R={};
R.waitCurve=await go("curve","svg.ulx-cv");
R.curve=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");if(!b)return "NOBOX";var s=b.querySelector("svg.ulx-cv");var pk=b.querySelector("path.is-peak");var av=b.querySelector("path.is-avg");var st=b.querySelector(".ulx-tl-count");var rb=s?s.getBoundingClientRect():null;return JSON.stringify({hasSvg:!!s,sels:b.querySelectorAll("select").length,nPts:pk?pk.getAttribute("d").split("L").length:0,tickTxt:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}),peakLen:pk?Math.round(pk.getTotalLength()):null,avgLen:av?Math.round(av.getTotalLength()):null,stat:st?st.textContent:null,legend:b.querySelectorAll(".ulx-cv-lg").length,svgW:rb?Math.round(rb.width):null,svgH:rb?Math.round(rb.height):null,pt1st:pk?pk.getAttribute("d").slice(0,40):null})'));
await shotMain("rev-curve-real.png");
// 粒度是否真的重绘
R.d10=await raw(IN('var s=d.querySelector(".ulx-tl-sel[data-cv=bucket]");if(!s)return "nosel";s.value="600";s.dispatchEvent(new w.Event("change"));return s.options[s.selectedIndex].text'));
await sleep(3000);
R.curve600=await raw(IN('var pk=d.querySelector("path.is-peak");return JSON.stringify({d:pk?pk.getAttribute("d").slice(0,50):null,n:pk?pk.getAttribute("d").split("L").length:0})'));
// 玩家详情
R.waitPd=await go("player","svg.ulx-pd-bars");
R.pd=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");if(!b)return "NOBOX";var s=b.querySelector("svg.ulx-pd-bars");var sel=b.querySelector(".ulx-tl-sel[data-pd=picker]");return JSON.stringify({opts:sel?sel.options.length:0,optTxt:sel?Array.prototype.map.call(sel.options,function(o){return o.textContent}).join(","):null,cards:b.querySelectorAll(".ulx-card").length,cardK:Array.prototype.map.call(b.querySelectorAll(".ulx-card-k"),function(x){return x.textContent}).join("|"),cardV:Array.prototype.map.call(b.querySelectorAll(".ulx-card-num"),function(x){return x.textContent}).join("|"),bars:s?s.querySelectorAll("rect.ulx-pd-bar").length:0,meta:Array.prototype.map.call(b.querySelectorAll(".ulx-meta-k"),function(x){return x.textContent}).join("|"),metaV:Array.prototype.map.call(b.querySelectorAll(".ulx-meta-v"),function(x){return x.textContent}).join("|"),rows:b.querySelectorAll(".ulx-tbl-row").length,sect:Array.prototype.map.call(b.querySelectorAll(".ulx-sec-title"),function(x){return x.textContent}).join("|")})'));
await shotMain("rev-pd-real.png");
// 单点曲线
R.onePt=await raw(IN('w.__STUB=null;w.__REQ=[];w.fetch=function(u,o){w.__REQ.push(String(u));var s=w.__STUB||{};var k=String(u).indexOf("kind=curve")>=0?"curve":"other";var body=(s[k]===undefined?{err:"nostub"}:s[k]);return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(body)},text:function(){return Promise.resolve(JSON.stringify(body))}})};return "ok"'));
await go("curve","svg.ulx-cv");
await raw(IN('w.__STUB={curve:{points:[{t:1790814588,peak:7,avg:3}]}};var s=d.querySelector(".ulx-tl-sel[data-cv=bucket]");s.value="600";s.dispatchEvent(new w.Event("change"));return 1'));
await sleep(2000);
R.onePoint=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");var pk=b.querySelector("path.is-peak");var st=b.querySelector(".ulx-tl-count");var s=b.querySelector("svg.ulx-cv");return JSON.stringify({hasSvg:!!s,peakD:pk?pk.getAttribute("d"):null,peakLen:pk?Math.round(pk.getTotalLength()):null,ticks:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}).join("|"),stat:st?st.textContent:null,circles:b.querySelectorAll("svg.ulx-cv circle").length})'));
await shotMain("rev-curve-onepoint.png");
// 全 0
await raw(IN('w.__STUB={curve:{points:Array.from({length:24},function(_,i){return {t:1790814588-i*3600,peak:0,avg:0}})}};var s=d.querySelector(".ulx-tl-sel[data-cv=bucket]");s.value="3600";s.dispatchEvent(new w.Event("change"));return 1'));
await sleep(2000);
R.allZero=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");var pk=b.querySelector("path.is-peak");return JSON.stringify({ticks:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}).join("|"),peakLen:pk?Math.round(pk.getTotalLength()):null,peakD:pk?pk.getAttribute("d").slice(0,40):null,stat:b.querySelector(".ulx-tl-count").textContent})'));
await shotMain("rev-curve-allzero.png");
// 720 点
await raw(IN('w.__STUB={curve:{points:Array.from({length:720},function(_,i){return {t:1790814588-i*600,peak:20+(i%7),avg:8+(i%5)}})}};var s=d.querySelector(".ulx-tl-sel[data-cv=bucket]");s.value="600";s.dispatchEvent(new w.Event("change"));return 1'));
await sleep(2500);
R.pts720=await raw(IN('var pk=d.querySelector("path.is-peak");var svg=d.querySelector("svg.ulx-cv");var r=svg.getBoundingClientRect();var xs=pk.getAttribute("d").split("L").map(function(q){return parseFloat(q.trim().split(" ")[0])});return JSON.stringify({n:xs.length,x0:xs[0],x1:xs[1],dx:+(xs[1]-xs[0]).toFixed(3),boxW:Math.round(r.width),boxH:Math.round(r.height),svgBBox:JSON.stringify(svg.getBBox()),peakLen:Math.round(pk.getTotalLength())})'));
await shotMain("rev-curve-720.png");
R.errs=errs.slice(0,6);
console.log(JSON.stringify(R,null,1));ws.close();
