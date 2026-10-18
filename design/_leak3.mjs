import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "E" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 300); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);
const SNAP = "_G.__snap = {}\nlocal seen, hidden = 0, 0\nlocal function walk(p, path, visible)\n  if not IsValid(p) then return end\n  local vis = visible\n  if p.IsVisible then local ok, v = pcall(p.IsVisible, p) if ok then vis = vis and v end end\n  if not vis then hidden = hidden + 1 return end\n  if p.GetText then\n    local ok, t = pcall(p.GetText, p)\n    if ok and type(t) == \"string\" and t ~= \"\" then\n      seen = seen + 1\n      _G.__snap[tostring(p) .. \"|\" .. path] = t\n    end\n  end\n  if p.GetChildren then\n    local ok, kids = pcall(p.GetChildren, p)\n    if ok and kids then for i, c in ipairs(kids) do walk(c, path .. \"/\" .. i, vis) end end\n  end\nend\nfor _, p in ipairs(vgui.GetAll() or {}) do walk(p, \"root\", true) end\nreturn { visibleTexts = seen, hiddenPanels = hidden }";
const LEAK = "local L = ULib.ulx_lang\nlocal prev = L.current\nL.load(\"zh-cn\")\nlocal zh = {}\nfor k, v in pairs(L.data) do if type(v) == \"string\" and #v > 3 then zh[v] = k end end\nL.load(\"en\")\nlocal byKey = {}\nlocal n = 0\nfor key, txt in pairs(_G.__snap or {}) do\n  local k = zh[txt]\n  if k then n = n + 1 byKey[k] = (byKey[k] or 0) + 1 end\nend\nlocal list = {}\nfor k, c in pairs(byKey) do list[#list+1] = c .. \"x \" .. k end\ntable.sort(list)\nL.load(prev)\nreturn { leaked = n, distinctKeys = #list, keys = table.concat(list, \" | \"):sub(1, 900) }";

console.log("zh:  " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"zh-cn\") return { ok = true }")));
await sleep(1500);
console.log("snap:" + JSON.stringify(await cli(SNAP)));
console.log("en:  " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"en\") return { ok = true }")));
await sleep(2500);
const r = await cli(LEAK);
console.log("leak:" + JSON.stringify(r, null, 1).slice(0, 1300));