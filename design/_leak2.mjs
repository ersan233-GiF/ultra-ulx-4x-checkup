import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "D" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 300); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);
const SNAP = "_G.__snap = {}\nlocal seen = 0\nlocal function walk(p, path)\n  if not IsValid(p) then return end\n  if p.GetText then\n    local ok, t = pcall(p.GetText, p)\n    if ok and type(t) == \"string\" and t ~= \"\" then\n      seen = seen + 1\n      _G.__snap[tostring(p) .. \"|\" .. path] = t\n    end\n  end\n  if p.GetChildren then\n    local ok, kids = pcall(p.GetChildren, p)\n    if ok and kids then\n      for i, c in ipairs(kids) do walk(c, path .. \"/\" .. i) end\n    end\n  end\nend\nfor _, p in ipairs(vgui.GetAll() or {}) do walk(p, \"root\") end\nreturn { panels = seen, current = ULib.ulx_lang.current }";
const LEAK = "local L = ULib.ulx_lang\nlocal prev = L.current\nL.load(\"zh-cn\")\nlocal zh = {}\nfor k, v in pairs(L.data) do if type(v) == \"string\" and #v > 3 then zh[v] = k end end\nL.load(\"en\")\nlocal leaks = {}\nfor key, txt in pairs(_G.__snap or {}) do\n  if zh[txt] then leaks[#leaks+1] = txt .. \"  [\" .. zh[txt] .. \"]\" end\nend\ntable.sort(leaks)\nlocal out = {}\nfor i = 1, math.min(#leaks, 25) do out[#out+1] = leaks[i] end\nL.load(prev)\nreturn { count = #leaks, sample = table.concat(out, \" ;; \") }";

console.log("switch zh: " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"zh-cn\") return { lang = ULib.ulx_lang.current }")));
await sleep(1500);
console.log("snapshot:  " + JSON.stringify(await cli(SNAP)));
console.log("switch en: " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"en\") return { lang = ULib.ulx_lang.current }")));
await sleep(2500);
console.log("leaks:     " + JSON.stringify(await cli(LEAK), null, 1).slice(0, 1400));