import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 25000) => {
  const id = "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const srv = (code) => call("lua", { code });
const cli = (code) => call("client", { action: "lua", payload: { code } });

console.log("server lang: " + JSON.stringify(await srv("local L = ULib.ulx_lang\nreturn { current = tostring(L.current), loaded = L.data and (function() local c = 0 for _ in pairs(L.data) do c = c + 1 end return c end)() or 0 }")));
console.log("client lang: " + JSON.stringify(await cli("local L = ULib.ulx_lang\nreturn { current = tostring(L.current), loaded = L.data and (function() local c = 0 for _ in pairs(L.data) do c = c + 1 end return c end)() or 0 }")));
/* The same key rendered under each of the four languages, on the client. */
console.log("per lang:    " + JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal saved = L.current\nlocal out = {}\nfor _, lang in ipairs({ \"en\", \"zh-cn\", \"ru\", \"lzh\" }) do\n  L.switch(lang)\n  out[lang] = L.T(\"cmd_kick\") .. \" / \" .. L.T(\"ui_ban\") .. \" / \" .. L.T(\"cat_fun\")\nend\nL.switch(saved)\nreturn out", 40000)));
/* A key missing from the current language must fall back rather than show the raw key. */
console.log("fallback:    " + JSON.stringify(await cli("local L = ULib.ulx_lang\nreturn { missing = L.T(\"this_key_does_not_exist\"), emptyCheck = L.T(\"sv_motd_url\") }")));
/* The server sends a key, the client renders it in whatever language it is on. */
console.log("chan en:     " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"en\") return { now = ULib.ulx_lang.current }")));
await srv("local p = player.GetAll()[1] ULib.ulx_lang.keyedTsay(p, \"bhop_disabled\") return { sent = true }");
await sleep(1000);
console.log("chan zh:     " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"zh-cn\") return { now = ULib.ulx_lang.current }")));
await srv("local p = player.GetAll()[1] ULib.ulx_lang.keyedTsay(p, \"bhop_disabled\") return { sent = true }");
await sleep(1000);
console.log("channel:     " + JSON.stringify(await cli("_G.__lang = {}\nlocal orig = chat.AddText\nchat.AddText = function(...) local n = select(\"#\", ...) local parts = {} for i = 1, n do parts[#parts+1] = tostring(select(i, ...)) end _G.__lang[#_G.__lang+1] = table.concat(parts, \" | \"):sub(1, 70) return orig(...) end\nreturn { wrapped = true }")));