import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 30000) => {
  const id = "S" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 220); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 40000);

console.log("per lang: " + JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal out = {}\nfor _, lang in ipairs({ \"zh-cn\", \"en\", \"ru\", \"lzh\" }) do\n  L.load(lang)\n  local c = 0\n  for _ in pairs(L.data) do c = c + 1 end\n  out[lang] = c .. \"  probe=\" .. tostring(L.T(\"cmd_kick\"))\nend\nreturn out")));
/* Does the file even exist where include looks? */
console.log("exists:   " + JSON.stringify(await cli("local out = {}\nfor _, lang in ipairs({ \"zh-cn\", \"en\", \"ru\", \"lzh\" }) do\n  out[lang] = tostring(file.Exists(\"ulx/language/\" .. lang .. \".lua\", \"LUA\"))\nend\nreturn out")));
/* What does a manual run produce? */
console.log("manual:   " + JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal old = L.data\nL.data = {}\nlocal before = 0\nlocal ok, err = pcall(include, \"ulx/language/ru.lua\")\nfor _ in pairs(L.data) do before = before + 1 end\nlocal probe = L.data[\"cmd_kick\"]\nL.data = old\nreturn { ok = ok, err = ok and \"none\" or tostring(err), entries = before, probe = tostring(probe) }")));