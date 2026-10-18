import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 30000) => {
  const id = "M" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 40000);

/* Wrap T and record every lookup that comes back as the key itself. */
console.log("wrap: " + JSON.stringify(await cli("local L = ULib.ulx_lang\nif not _G.__miss then\n  _G.__miss = { count = 0, hits = {} }\n  local orig = L.T\n  L.T = function(key, ...)\n    local r = orig(key, ...)\n    if r == key then _G.__miss.count = _G.__miss.count + 1 _G.__miss.hits[key] = (_G.__miss.hits[key] or 0) + 1 end\n    return r\n  end\nend\nreturn { wrapped = true }")));
/* Drive every category, group and tab name the way the UI does. */
console.log("drive: " + JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal cats, groups = {}, {}\nfor k in pairs(ULib.ulx_lang.data or {}) do\n  if k:sub(1, 4) == \"cat_\" then cats[#cats+1] = k:sub(5) end\n  if k:sub(1, 6) == \"group_\" then groups[#groups+1] = k:sub(7) end\nend\nlocal tried = 0\nfor _, c in ipairs(cats) do xgui.translateCategory(c) tried = tried + 1 end\nfor _, g in ipairs(groups) do xgui.translateGroup(g) tried = tried + 1 end\nif xgui.data and xgui.data.modules then\n  for name in pairs(xgui.data.modules) do L.T(\"tab_\" .. name) tried = tried + 1 end\nend\nreturn { tried = tried, cats = #cats, groups = #groups }")));
await sleep(1500);
console.log("misses: " + JSON.stringify(await cli("local m = _G.__miss\nlocal list = {}\nfor k, v in pairs(m.hits) do list[#list+1] = k .. \" x\" .. v end\ntable.sort(list)\nlocal out = {}\nfor i = 1, math.min(#list, 40) do out[#out+1] = list[i] end\nreturn { total = m.count, distinct = #list, sample = table.concat(out, \", \") }")));
console.log("clean: " + JSON.stringify(await cli("_G.__miss = nil return { ok = true }")));