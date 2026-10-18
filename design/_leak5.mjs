import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "H" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);
console.log("open: " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"zh-cn\") pcall(xgui.show) return { ok = true }")));
await sleep(3000);
console.log("snap: " + JSON.stringify(await cli("if not IsValid(xgui.anchor) then return { err = \"no anchor\" } end\n_G.__s = {}\nlocal n = 0\nlocal function walk(p)\n  if not IsValid(p) then return end\n  if p.GetText then\n    local ok, t = pcall(p.GetText, p)\n    if ok and type(t) == \"string\" and t ~= \"\" then n = n + 1 _G.__s[tostring(p)] = t end\n  end\n  if p.GetChildren then\n    local ok, kids = pcall(p.GetChildren, p)\n    if ok and kids then for _, c in ipairs(kids) do walk(c) end end\n  end\nend\nwalk(xgui.anchor)\nreturn { inXgui = n }")));
console.log("en:   " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"en\") return { ok = true }")));
await sleep(2500);
const r = await cli("local L = ULib.ulx_lang\nlocal prev = L.current\nL.load(\"zh-cn\")\nlocal zh = {}\nfor k, v in pairs(L.data) do if type(v) == \"string\" and #v > 3 then zh[v] = k end end\nL.load(\"en\")\nlocal n, keys = 0, {}\nfor _, txt in pairs(_G.__s or {}) do local k = zh[txt] if k then n = n + 1 keys[k] = true end end\nlocal d = 0 for _ in pairs(keys) do d = d + 1 end\nlocal list = {} for k in pairs(keys) do list[#list+1] = k end table.sort(list)\nL.load(prev)\nreturn { leaked = n, distinct = d, keys = table.concat(list, \", \"):sub(1, 700) }");
console.log("leak: " + JSON.stringify(r, null, 1).slice(0, 1200));