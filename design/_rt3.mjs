import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 25000) => {
  const id = "T" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const srv = (code) => call("lua", { code });
const cli = (code) => call("client", { action: "lua", payload: { code } });

console.log("proto:  " + JSON.stringify(await srv("return { proto = tostring(ULib.ulx_lang.PROTO) }")));
console.log("client: " + JSON.stringify(await cli("return { proto = tostring(ULib.ulx_lang.PROTO), warned = tostring(ULib.ulx_lang.__protoWarned) }")));
console.log("wrap:   " + JSON.stringify(await cli("_G.__c = { two = 0, four = 0, msgs = {} }\nlocal orig = chat.AddText\nchat.AddText = function(...)\n  local n = select(\"#\", ...)\n  if n == 2 then _G.__c.two = _G.__c.two + 1 elseif n == 4 then _G.__c.four = _G.__c.four + 1 end\n  local parts = {}\n  for i = 1, n do parts[#parts+1] = tostring(select(i, ...)) end\n  _G.__c.msgs[#_G.__c.msgs+1] = table.concat(parts, \" | \"):sub(1, 80)\n  return orig(...)\nend\nreturn { ok = true }")));
console.log("single: " + JSON.stringify(await srv("local p = player.GetAll()[1] ULib.ulx_lang.keyedTsay(p, \"bhop_disabled\") return { sent = true }")));
await sleep(1200);
console.log("error:  " + JSON.stringify(await srv("local p = player.GetAll()[1] ULib.ulx_lang.keyedTsayError(p, \"chat_psay_self\") return { sent = true }")));
await sleep(1200);
console.log("labeled:" + JSON.stringify(await srv("local p = player.GetAll()[1] ULib.ulx_lang.keyedTsayLabeled(p, ULib.COLOR_INFO, \"chat_psay_from\", { \"Tester\" }, color_white, \"hello there\") return { sent = true }")));
await sleep(1200);
console.log("got:    " + JSON.stringify(await cli("return { two = _G.__c.two, four = _G.__c.four, msgs = table.concat(_G.__c.msgs, \" ;; \") }")));
console.log("clean:  " + JSON.stringify(await cli("_G.__c = nil return { ok = true }")));