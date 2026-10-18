import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "Z" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 250); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);

console.log("client files: " + JSON.stringify(await cli("return { cl = #file.Find(\"ulx/modules/cl/*.lua\", \"LUA\"), sh = #file.Find(\"ulx/modules/sh/*.lua\", \"LUA\"), xgui = type(xgui), xlib = type(xlib) }")));
console.log("menu:         " + JSON.stringify(await cli("local ok, err = pcall(xgui.show, \"commands\")\nreturn { ok = ok, err = ok and \"none\" or tostring(err), initialized = tostring(xgui and xgui.initialized), anchor = tostring(xgui and IsValid(xgui.anchor)), tabs = xgui and xgui.modules and #xgui.modules.tab or -1 }")));
await sleep(2500);
console.log("visible:      " + JSON.stringify(await cli("return { visible = tostring(xgui and xgui.anchor and xgui.anchor:IsVisible()) }")));