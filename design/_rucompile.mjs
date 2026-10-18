import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 30000) => {
  const id = "C" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 400); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 40000);

console.log(JSON.stringify(await cli("local src = file.Read(\"ulx/language/ru.lua\", \"LUA\")\nif not src then return { err = \"file.Read nil\" } end\nlocal fn, err = compilestring(src, \"ru.lua\")\nif not fn then return { compile = \"FAILED\", err = tostring(err) } end\nreturn { compile = \"ok\", len = #src, first = src:sub(1, 40) }"), null, 1).slice(0, 700));
console.log(JSON.stringify(await cli("local src = file.Read(\"ulx/language/ru.lua\", \"LUA\")\nlocal fn = compilestring(src, \"ru.lua\")\nlocal L = ULib.ulx_lang\nlocal old = L.data\nL.data = {}\nlocal ok, err = pcall(fn)\nlocal c = 0\nfor _ in pairs(L.data) do c = c + 1 end\nlocal probe = L.data[\"cmd_kick\"]\nL.data = old\nreturn { ok = ok, err = ok and \"none\" or tostring(err), entries = c, probe = tostring(probe) }"), null, 1).slice(0, 700));