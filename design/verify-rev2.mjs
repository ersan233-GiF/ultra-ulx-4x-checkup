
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
const IN=(body)=>'(function(){var w=document.getElementById("frame").contentWindow;var d=w.document;'+body+'})()';
const shot=async(n,x,y,ww,h)=>{const s=await send("Page.captureScreenshot",{format:"png",clip:{x,y,width:ww,height:h,scale:1}});fs.writeFileSync(path.join(SHOTS,n),Buffer.from(s.result.data,"base64"));return n};
await send("Page.enable");await send("Runtime.enable");
// 确保二级面板打开
const openSp=async()=>{ for(let i=0;i<6;i++){ const n=await raw(IN('var x=d.getElementById("ulx-sp-body");return x?x.children.length:-1')); if(n>0)return n; await raw(IN('var b=d.querySelector(".sidebar-btn[data-module=logs]");if(b)b.click();return 1')); await sleep(900);} return 0; };
const R={};
R.spKids=await openSp();
R.navHTML=await raw(IN('var x=d.getElementById("ulx-sp-body");return x?x.outerHTML.slice(0,600):"NONE"'));
// 点曲线（多种选择器兜底）
const clickPage=async(pg)=>{
  const sels=['#ulx-sp-body [data-page='+JSON.stringify(pg)+']','#ulx-sp-body [data-p='+JSON.stringify(pg)+']','#ulx-sp-body [data-id='+JSON.stringify(pg)+']'];
  for(const s of sels){const ok=await raw(IN('var e=d.querySelector('+JSON.stringify(s)+');if(!e)return 0;e.click();return 1'));if(ok===1)return s;}
  const byText=await raw(IN('var want='+JSON.stringify(pg)+';var nx=d.querySelectorAll("#ulx-sp-body *");for(var i=0;i<nx.length;i++){if(nx[i].children.length===0&&nx[i].textContent&&nx[i].textContent.trim().length&&nx[i].closest("button,[role=button],li,a")){}}return "textfallback"'));
  return byText;
};
await clickPage("curve"); await sleep(2500);
R.curPage=await raw(IN('return w.ULX_PAGES?String(w.ULX_PAGES.current()):"?"'));
R.realCurve=await raw(IN('var b=d.getElementById("ulx-mainpanel-body");if(!b)return "NOBOX";var s=b.querySelector("svg.ulx-cv");var pk=b.querySelector("path.is-peak");var st=b.querySelector(".ulx-tl-count");return JSON.stringify({kids:b.children.length,sels:b.querySelectorAll("select").length,hasSvg:!!s,tickTxt:Array.prototype.map.call(b.querySelectorAll("text.ulx-cv-tick"),function(t){return t.textContent}),peakLen:pk?Math.round(pk.getTotalLength()):null,nPts:pk?pk.getAttribute("d").split("L").length:0,stat:st?st.textContent:null,legend:b.querySelectorAll(".ulx-cv-lg").length,head:b.textContent.replace(/\s+/g," ").slice(0,80)})'));
const box=JSON.parse(await raw('(function(){var f=document.getElementById("frame");var r=f.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y})})()'));
await shot("rev-curve-real.png",Math.round(box.x)+174,Math.round(box.y)+38,784,464);
R.errs=errs.slice(0,5);
console.log(JSON.stringify(R,null,1)); ws.close();
