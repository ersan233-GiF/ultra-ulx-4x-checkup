import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);
console.log("open: " + JSON.stringify(await cli("pcall(xgui.show) return { ok = true }")));
await sleep(3000);
console.log(JSON.stringify(await cli("local L = ULib.ulx_lang\nif IsValid(xgui.anchor) == false then return { err = \"no anchor\" } end\nlocal target = nil\nfor p, rec in pairs(xgui._keyedText) do\n  if IsValid(p) and p.GetText and rec.key == \"groups_team\" then target = p break end\nend\nif not target then return { err = \"groups_team not registered\" } end\nlocal before = target:GetText()\nlocal initialised = tostring(xgui.initialized)\n-- The real path a user takes.\nlocal ok, err = pcall(L.switch, \"en\")\nlocal after = target:GetText()\nlocal cur = L.current\nL.switch(\"zh-cn\")\nreturn { initialised = initialised, switchOk = ok, switchErr = ok and \"none\" or tostring(err),\n         before = before, after = after, current = cur, viaHook = (before ~= after) }"), null, 1).slice(0, 1000));