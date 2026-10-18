import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 60000) => {
  const id = "U" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 300); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 60000);

console.log("1 ui exists: " + JSON.stringify(await cli("return { uiOpen = type(ulx.uiOpen), uiSend = type(ulx.uiSend), uiHandle = type(ulx.uiHandle), isOpen = tostring(ulx.uiIsOpen()) }")));
console.log("2 open:      " + JSON.stringify(await cli("local ok, err = pcall(ulx.uiOpen)\nreturn { ok = ok, err = ok and \"none\" or tostring(err), isOpen = tostring(ulx.uiIsOpen()) }")));
await sleep(6000);
console.log("3 panel:     " + JSON.stringify(await cli("local f = nil\nfor _, p in ipairs(vgui.GetTable and vgui.GetTable() or {}) do end\n-- Find our frame by walking the panel table.\nlocal found = nil\nfor _, p in pairs( (vgui.GetTable and vgui.GetTable()) or {} ) do\n  if IsValid(p) and p.html and IsValid(p.html) then found = p end\nend\nif not found then return { found = false } end\nlocal h = found.html\nlocal ok, doc = pcall(function() return h:GetHTMLControl() end)\nreturn { found = true, w = found:GetWide(), h = found:GetTall(), visible = tostring(found:IsVisible()) }")));