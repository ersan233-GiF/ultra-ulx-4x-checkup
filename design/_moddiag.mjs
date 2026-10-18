import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "Y" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 250); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);

console.log("modules: " + JSON.stringify(await cli("return {\n  loadModules = type(ulx.loadModules),\n  dirs = ulx.MODULE_DIRS and #ulx.MODULE_DIRS or -1,\n  xlib = type(xlib),\n  xguiClient = type(xgui),\n  ulxClLib = type(ULib.redirect),\n  statsClient = type(ULX_STATS),\n  clFiles = #file.Find(\"ulx/modules/cl/*.lua\", \"LUA\"),\n  shFiles = #file.Find(\"ulx/modules/sh/*.lua\", \"LUA\"),\n}")));
/* Run the loader by hand and capture what it says. */
console.log("reload:  " + JSON.stringify(await cli("local failed = ulx.loadModules()\nreturn { failed = #failed, first = failed[1] and tostring(failed[1]):sub(1, 200) or \"none\", xgui = type(xgui) }")));