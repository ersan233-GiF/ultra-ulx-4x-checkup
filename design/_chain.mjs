import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 60000) => {
  const id = "V" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 300); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 60000);
const srv = (code) => call("server", { action: "lua", payload: { code } }, 60000);

console.log("registries: " + JSON.stringify(await cli("local n = 0 for _ in pairs(ulx.uiLocal or {}) do n = n + 1 end\nreturn { local = n, remote = (function() local c = 0 for _ in pairs(ulx.uiRemote or {}) do c = c + 1 end return c end)(), sharedFile = type(ulx.uiHandleServer) }")));
console.log("server reg: " + JSON.stringify(await srv("return { remote = (function() local c = 0 for _ in pairs(ulx.uiRemote or {}) do c = c + 1 end return c end)() }")));
console.log("open:       " + JSON.stringify(await cli("local ok, err = pcall(ulx.uiOpen)\nreturn { ok = ok, err = ok and \"none\" or tostring(err), isOpen = tostring(ulx.uiIsOpen()) }")));
await sleep(9000);
/* Ask the page what it sees. It reports the file list once Lua answers. */
console.log("page state: " + JSON.stringify(await cli("local f = nil\nfor _, p in pairs(vgui.GetTable and vgui.GetTable() or {}) do if IsValid(p) and p.html and IsValid(p.html) then f = p end end\nif not f then return { frame = false } end\nreturn { frame = true, w = f:GetWide(), visible = tostring(f:IsVisible()) }")));