import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "B" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 250); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);
console.log("CLIENT: " + JSON.stringify(await cli("local mods = 0\nfor _, t in ipairs({ \"cl\", \"sh\" }) do\n  for _, f in ipairs(file.Find(\"ulx/modules/\" .. t .. \"/*.lua\", \"LUA\")) do mods = mods + 1 end\nend\nreturn {\n  loadCore = type(ulx.loadCore),\n  coreEntries = #ulx.CORE,\n  moduleFiles = mods,\n  lang = tostring(ULib.ulx_lang.current),\n  T = type(ULib.ulx_lang.T),\n  xgui = type(xgui),\n  keyedText = type(xgui and xgui.refreshKeyedText),\n}")));