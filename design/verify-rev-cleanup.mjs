
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const list=await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab=list.find(x=>x.type==="page"&&x.url.includes("preview"));
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>{ws.onopen=r});
let id=0;const pend=new Map();
ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
const send=(me,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:me,params:p||{}}))});
await send("Page.enable");await send("Runtime.enable");
await send("Page.reload",{ignoreCache:true});
await sleep(9000);
const r=await send("Runtime.evaluate",{returnByValue:true,expression:'(function(){var w=document.getElementById("frame").contentWindow;return JSON.stringify({stub:!!w.__STUB,req:w.__REQ?w.__REQ.length:null,fetchNative:/native code/.test(String(w.fetch))})})()'});
console.log("AFTER RELOAD: "+r.result.result.value);ws.close();
