import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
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
await send("Page.navigate", { url: "file:///" + path.join(DIR, "app/index.html").replace(/\\/g, "/") + "?_c=" + Date.now() });
await sleep(3200);
const tests = [
  ["steamcommunity xml", "https://steamcommunity.com/profiles/76561198866528219/?xml=1"],
  ["steamstatic 目录", "https://avatars.steamstatic.com/"],
  ["api.steampowered", "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?steamids=76561198866528219"],
];
for (const [name, url] of tests) {
  const code = "fetch(" + JSON.stringify(url) + ",{mode:\"cors\"}).then(function(r){return r.text().then(function(t){return {ok:r.ok,status:r.status,len:t.length,head:t.slice(0,120)};});}).catch(function(e){return {__err:String(e.message||e)};})";
  const r = await ev(code, true);
  console.log(name.padEnd(22) + "  " + JSON.stringify(r).slice(0, 240));
}
ws.close();