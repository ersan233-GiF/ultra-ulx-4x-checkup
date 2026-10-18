import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 60000) => {
  const id = "N" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 60000);
console.log("1 open:     " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"zh-cn\")\npcall(xgui.show, \"commands\")\nreturn { initialized = tostring(xgui.initialized), hasAnchor = tostring(IsValid(xgui.anchor)), tabs = #(xgui.modules.tab or {}) }")));
await sleep(6000);
console.log("2 snapshot: " + JSON.stringify(await cli("_G.__z = {}\nlocal function walk(p)\n  if not IsValid(p) then return end\n  if p.GetText then local ok, t = pcall(p.GetText, p) if ok and type(t) == \"string\" and t ~= \"\" then _G.__z[tostring(p)] = t end end\n  if p.GetChildren then local ok, k = pcall(p.GetChildren, p) if ok and k then for _, c in ipairs(k) do walk(c) end end end\nend\nif IsValid(xgui.anchor) then walk(xgui.anchor) end\nlocal n = 0 for _ in pairs(_G.__z) do n = n + 1 end\nlocal r = 0 for _ in pairs(xgui._keyedText or {}) do r = r + 1 end\nreturn { texts = n, registered = r, current = ULib.ulx_lang.current }")));
console.log("3 switch:   " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"en\") return { lang = ULib.ulx_lang.current }")));
await sleep(4000);
console.log("4 count:    " + JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal prev = L.current\nL.load(\"zh-cn\")\nlocal zh = {}\nfor k, v in pairs(L.data) do if type(v) == \"string\" and #v > 3 then zh[v] = k end end\nL.load(prev)\nlocal n, keys = 0, {}\nfor _, t in pairs(_G.__z or {}) do local k = zh[t] if k then n = n + 1 keys[k] = true end end\nlocal d = 0 for _ in pairs(keys) do d = d + 1 end\nreturn { stillChinese = n, distinctKeys = d, current = L.current }")));