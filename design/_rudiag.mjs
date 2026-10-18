import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 30000) => {
  const id = "R" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 40000);

/* Try to load the file by hand so the error surfaces. */
console.log(JSON.stringify(await cli("local ok, e = pcall(function()\n  local f = file.Read(\"ulx/language/ru.lua\", \"LUA\")\n  if not f then return \"file.Read returned nil\" end\n  local chunk, err = loadstring(f, \"ru.lua\")\n  if not chunk then return \"compile error: \" .. tostring(err) end\n  local ok2, err2 = pcall(chunk)\n  if not ok2 then return \"run error: \" .. tostring(err2) end\n  return \"loaded, T entries = \" .. tostring(ULib.ulx_lang.T(\"__probe_missing\"))\nend)\nreturn { result = tostring(e) }")));
/* And what switch reports. */
console.log(JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal ok, e = pcall(L.switch, \"ru\")\nlocal count = 0\nif L.data then for _ in pairs(L.data) do count = count + 1 end end\nreturn { ok = ok, err = ok and \"none\" or tostring(e), entries = count, current = tostring(L.current) }")));