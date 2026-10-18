const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const tab = list.find(x => x.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(res => { ws.onopen = res; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
const ev = async (expr, awaitPromise) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: !!awaitPromise });
  if (r.result && r.result.exceptionDetails) return { __err: String((r.result.exceptionDetails.exception||{}).description||"").split("\n")[0] };
  return r.result.result.value;
};
await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: "http://127.0.0.1:18877/app/index.html?_c=" + Date.now() });
await sleep(4000);
console.log("origin = " + await ev("location.origin"));
const tests = [
  ["steamcommunity xml", "https://steamcommunity.com/profiles/76561198866528219/?xml=1"],
  ["api.steampowered", "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?steamids=76561198866528219"],
  ["avatars 目录", "https://avatars.steamstatic.com/"],
];
for (const [name, url] of tests) {
  const code = "fetch(" + JSON.stringify(url) + ",{mode:\"cors\"}).then(function(r){return r.text().then(function(t){return {ok:r.ok,status:r.status,len:t.length,head:t.slice(0,150)};});}).catch(function(e){return {__err:String(e.message||e)};})";
  const r = await ev(code, true);
  console.log(name.padEnd(20) + "  " + JSON.stringify(r).slice(0, 300));
}
/* 顺带测 img 能不能直接加载（img 不受 CORS 限制，只要能拿到 URL）*/
const imgTest = "new Promise(function(res){var i=new Image();i.onload=function(){res({ok:true,w:i.naturalWidth,h:i.naturalHeight});};i.onerror=function(){res({ok:false});};i.src=\"https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg\";setTimeout(function(){res({timeout:true});},8000);})";
console.log("\nimg 加载（一个公开头像）: " + JSON.stringify(await ev(imgTest, true)));
ws.close();