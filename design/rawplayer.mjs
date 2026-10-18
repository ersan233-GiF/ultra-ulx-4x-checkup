const list = await (await fetch("http://127.0.0.1:9334/json/list")).json();
const tab = list.find(x => x.type === "page" && x.url.includes("preview"));
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const evp = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) return "抛错: " + String((r.result.exceptionDetails.exception||{}).description||"").split("\n")[0];
  return r.result.result.value;
};
await send("Page.enable"); await send("Runtime.enable");
console.log("/__player 原文: " + await evp("fetch(\"/__player\",{cache:\"no-store\"}).then(function(r){return r.text();}).catch(function(e){return \"ERR \"+e.message;})"));
console.log("/__stamp 原文: " + await evp("fetch(\"/__stamp\",{cache:\"no-store\"}).then(function(r){return r.text();}).catch(function(e){return \"ERR \"+e.message;})"));
ws.close();