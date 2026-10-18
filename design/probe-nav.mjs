
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const list=await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab=list.find(x=>x.type==="page"&&x.url.includes("preview"));
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>{ws.onopen=r});
let id=0;const pend=new Map();
ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
const send=(me,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:me,params:p||{}}))});
const raw=async(e)=>{const r=await send("Runtime.evaluate",{returnByValue:true,expression:e,awaitPromise:true});if(r.result&&r.result.exceptionDetails)return "EXC:"+JSON.stringify(r.result.exceptionDetails.text);return r.result.result.value};
const IN=(body)=>'(function(){var w=document.getElementById("frame").contentWindow;var d=w.document;'+body+'})()';
await send("Runtime.enable");
console.log("SPBODY: "+JSON.stringify(await raw(IN('var b=d.getElementById("ulx-sp-body");if(!b)return "NONE";return b.outerHTML.slice(0,700)'))));
console.log("PAGESFN: "+JSON.stringify(await raw(IN('return typeof w.ULX_PAGES'))));
console.log("CURFN: "+JSON.stringify(await raw(IN('return w.ULX_PAGES?String(w.ULX_PAGES.current()):"?"'))));
ws.close();
