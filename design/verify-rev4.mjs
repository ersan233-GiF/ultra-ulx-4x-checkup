
import fs from 'node:fs'; import path from 'node:path';
const DIR=process.argv[2]; const SHOTS=path.join(DIR,'shots'); fs.mkdirSync(SHOTS,{recursive:true});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const list=await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab=list.find(x=>x.type==="page"&&x.url.includes("preview"));
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>{ws.onopen=r});
let id=0;const pend=new Map();const reqs=[];
ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==="Network.requestWillBeSent"&&/__stats/.test(m.params.request.url))reqs.push(m.params.request.url.replace(/^http:\/\/127\.0\.0\.1:\d+/,""))};
const send=(me,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:me,params:p||{}}))});
const raw=async(e)=>{const r=await send("Runtime.evaluate",{returnByValue:true,expression:e,awaitPromise:true});if(r.result&&r.result.exceptionDetails)return "EXC:"+String(r.result.exceptionDetails.text);return r.result.result.value};
const IN=(body)=>'(function(){var w=document.getElementById("frame").contentWindow;var d=w.document;'+body+'})()';
await send("Page.enable");await send("Runtime.enable");await send("Network.enable");
await send("Page.reload",{ignoreCache:true});
for(let i=0;i<50;i++){await sleep(500);if(await raw(IN('return d.querySelector(".sidebar-btn[data-module=logs]")?1:0'))===1)break}
await sleep(2000);
const st=async()=>await raw(IN('var b=d.getElementById("ulx-mainpanel-body");return JSON.stringify({page:w.ULX_PAGES?String(w.ULX_PAGES.current()):"?",sp:d.getElementById("ulx-sp-body")?d.getElementById("ulx-sp-body").children.length:-1,hidden:b?b.hidden:null,kids:b?b.children.length:-1,head:b?b.textContent.replace(/\s+/g," ").slice(0,70):null})'));
const R={};
R.t0=await st();
// 打开二级面板
for(let i=0;i<6;i++){const s=JSON.parse(await st());if(s.sp>0&&!s.hidden)break;await raw(IN('var x=d.querySelector(".sidebar-btn[data-module=logs]");if(x)x.click();return 1'));await sleep(900)}
R.afterOpen=await st();
// 点玩家详情
reqs.length=0;
await raw(IN('var e=d.querySelector("#ulx-sp-body [data-page=player]");if(e)e.click();return 1'));
const trail=[];
for(let i=0;i<24;i++){await sleep(1000);const s=JSON.parse(await st());trail.push(i+1+"s "+s.page+" kids="+s.kids+" | "+String(s.head).slice(0,40));if(/总时长|没有|加载/.test(String(s.head))&&s.kids>0&&i>1)break}
R.trail=trail.slice(0,10);
R.pd=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");var sel=b.querySelector(".ulx-tl-sel[data-pd=picker]");var s=b.querySelector("svg.ulx-pd-bars");return JSON.stringify({opts:sel?sel.options.length:0,optTxt:sel?Array.prototype.map.call(sel.options,function(o){return o.textContent+"="+o.value}).join(" , "):null,cards:b.querySelectorAll(".ulx-card").length,cardK:Array.prototype.map.call(b.querySelectorAll(".ulx-card-k"),function(x){return x.textContent}).join("|"),cardV:Array.prototype.map.call(b.querySelectorAll(".ulx-card-num"),function(x){return x.textContent}).join("|"),bars:s?s.querySelectorAll("rect.ulx-pd-bar").length:0,metaV:Array.prototype.map.call(b.querySelectorAll(".ulx-meta-v"),function(x){return x.textContent}).join("|"),rows:b.querySelectorAll(".ulx-tbl-row").length,sect:Array.prototype.map.call(b.querySelectorAll(".ulx-sec-title"),function(x){return x.textContent}).join("|"),head:b.textContent.replace(/\s+/g," ").slice(0,220)})'));
const box=JSON.parse(await raw('(function(){var f=document.getElementById("frame");var r=f.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y})})()'));
const s2=await send("Page.captureScreenshot",{format:"png",clip:{x:Math.round(box.x)+174,y:Math.round(box.y)+38,width:784,height:464,scale:1}});
fs.writeFileSync(path.join(SHOTS,"rev-pd-real.png"),Buffer.from(s2.result.data,"base64"));
// 切人是否重拉
reqs.length=0;
const sw=await raw(IN('var sel=b=null;var b=d.getElementById("ulx-mainpanel-body");var s=b.querySelector(".ulx-tl-sel[data-pd=picker]");if(!s)return "nosel";if(s.options.length<1)return "one";s.selectedIndex=0;s.dispatchEvent(new w.Event("change"));return "switched"'));
await sleep(2500);
R.switchRes=sw; R.switchReqs=reqs.slice();
// 回到曲线并截图
await raw(IN('var e=d.querySelector("#ulx-sp-body [data-page=curve]");if(e)e.click();return 1'));
for(let i=0;i<20;i++){await sleep(1000);if(await raw(IN('return d.querySelector("#ulx-mainpanel-body svg.ulx-cv")?1:0'))===1)break}
R.cv=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");var pk=b.querySelector("path.is-peak");var st2=b.querySelector(".ulx-tl-count");var s=b.querySelector("svg.ulx-cv");var r=s.getBoundingClientRect();return JSON.stringify({nPts:pk?pk.getAttribute("d").split("L").length:0,ticks:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}).join("|"),stat:st2?st2.textContent:null,legend:b.querySelectorAll(".ulx-cv-lg").length,boxW:Math.round(r.width),boxH:Math.round(r.height),dx:+((740-50)/((pk?pk.getAttribute("d").split("L").length:2)-1)).toFixed(3)})'));
const s3=await send("Page.captureScreenshot",{format:"png",clip:{x:Math.round(box.x)+174,y:Math.round(box.y)+38,width:784,height:464,scale:1}});
fs.writeFileSync(path.join(SHOTS,"rev-curve-real.png"),Buffer.from(s3.result.data,"base64"));
R.errs=[];console.log(JSON.stringify(R,null,1));ws.close();
