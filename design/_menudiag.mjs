import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "X" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 250); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);

console.log("state:  " + JSON.stringify(await cli("return {\n  xgui = type(xgui),\n  initialized = tostring(xgui and xgui.initialized),\n  hasShow = type(xgui and xgui.show),\n  anchor = tostring(xgui and IsValid(xgui.anchor)),\n  modulesTab = xgui and xgui.modules and #xgui.modules.tab or -1,\n  modulesSetting = xgui and xgui.modules and #xgui.modules.setting or -1,\n}")));
console.log("concmd: " + JSON.stringify(await cli("local out = {}\nlocal cmds = {\"_xgui\", \"ulx\", \"xgui\", \"ulx_menu\"}\nfor _, c in ipairs(cmds) do out[c] = tostring(concommand.GetTable()[c] ~= nil) end\nreturn out")));
console.log("show:   " + JSON.stringify(await cli("local ok, err = pcall(xgui.show, \"commands\")\nreturn { ok = ok, err = ok and \"none\" or tostring(err), anchor = tostring(IsValid(xgui.anchor)) }")));
await sleep(2000);
console.log("after:  " + JSON.stringify(await cli("return { initialized = tostring(xgui.initialized), visible = tostring(xgui.anchor and xgui.anchor:IsVisible()) }")));