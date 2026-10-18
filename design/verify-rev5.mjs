
import fs from 'node:fs'; import path from 'node:path';
const DIR=process.argv[2]; const SHOTS=path.join(DIR,'shots');
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const list=await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab=list.find(x=>x.type==="page"&&x.url.includes("preview"));
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>{ws.onopen=r});
let id=0;const pend=new Map();
ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
const send=(me,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:me,params:p||{}}))});
const raw=async(e)=>{const r=await send("Runtime.evaluate",{returnByValue:true,expression:e,awaitPromise:true});if(r.result&&r.result.exceptionDetails)return "EXC:"+String(r.result.exceptionDetails.text);return r.result.result.value};
const IN=(body)=>'(function(){var w=document.getElementById("frame").contentWindow;var d=w.document;'+body+'})()';
await send("Page.enable");await send("Runtime.enable");
const R={};
await raw(IN('var e=d.querySelector("#ulx-sp-body [data-page=player]");if(e)e.click();return 1'));
for(let i=0;i<30;i++){await sleep(1000);const v=await raw(IN('var x=d.getElementById("ulx-mainpanel-body");return x&&x.querySelector(".ulx-card")?1:0'));if(v===1){R.ready=i+1+"s";break}}
R.pd=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");var sel=b.querySelector(".ulx-tl-sel[data-pd=picker]");var s=b.querySelector("svg.ulx-pd-bars");return JSON.stringify({opts:sel?sel.options.length:0,optTxt:sel?Array.prototype.map.call(sel.options,function(o){return o.textContent+"="+o.value}).join(" , "):null,cards:b.querySelectorAll(".ulx-card").length,cardK:Array.prototype.map.call(b.querySelectorAll(".ulx-card-k"),function(x){return x.textContent}).join("|"),cardV:Array.prototype.map.call(b.querySelectorAll(".ulx-card-num"),function(x){return x.textContent}).join("|"),bars:s?s.querySelectorAll("rect.ulx-pd-bar").length:0,barW:s&&s.querySelector("rect")?s.querySelector("rect").getAttribute("width"):null,metaK:Array.prototype.map.call(b.querySelectorAll(".ulx-meta-k"),function(x){return x.textContent}).join("|"),metaV:Array.prototype.map.call(b.querySelectorAll(".ulx-meta-v"),function(x){return x.textContent}).join("|"),rows:b.querySelectorAll(".ulx-tbl-row").length,sect:Array.prototype.map.call(b.querySelectorAll(".ulx-sec-title"),function(x){return x.textContent}).join("|"),scrollH:b.scrollHeight,clientH:b.clientHeight})'));
const box=JSON.parse(await raw('(function(){var f=document.getElementById("frame");var r=f.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y})})()'));
const s2=await send("Page.captureScreenshot",{format:"png",clip:{x:Math.round(box.x)+174,y:Math.round(box.y)+38,width:784,height:464,scale:1}});
fs.writeFileSync(path.join(SHOTS,"rev-pd-rendered.png"),Buffer.from(s2.result.data,"base64"));
console.log(JSON.stringify(R,null,1));ws.close();
