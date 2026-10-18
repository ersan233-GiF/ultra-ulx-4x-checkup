import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 40000) => {
  const id = "D" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 300); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);

/* Snapshot every visible text on every panel. */
const SNAP = [
_G.__snap = {}
local seen = 0
local function walk(p, path)
  if not IsValid(p) then return end
  if p.GetText then
    local ok, t = pcall(p.GetText, p)
    if ok and type(t) == "string" and t ~= "" then
      seen = seen + 1
      local key = tostring(p) .. "|" .. path
      _G.__snap[key] = t
    end
  end
  if p.GetChildren then
    local ok, kids = pcall(p.GetChildren, p)
    if ok and kids then
      for i, c in ipairs(kids) do walk(c, path .. "/" .. i) end
    end
  end
end
for _, p in ipairs(vgui.GetAll() or {}) do walk(p, "root") end
return { panels = seen, current = ULib.ulx_lang.current }
].join("\n");

console.log("snapshot zh: " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"zh-cn\") return { lang = ULib.ulx_lang.current }")));
await sleep(1500);
console.log("  taken:     " + JSON.stringify(await cli(SNAP)));
console.log("switch en:   " + JSON.stringify(await cli("ULib.ulx_lang.switch(\"en\") return { lang = ULib.ulx_lang.current }")));
await sleep(2000);
/* Compare: any text that is still a value of the zh-cn dictionary has not been refreshed. */
console.log("leaks:       " + JSON.stringify(await cli("local zh = {}\nlocal L = ULib.ulx_lang\nlocal prev = L.current\nL.load(\"zh-cn\")\nfor k, v in pairs(L.data) do if type(v) == \"string\" and #v > 3 then zh[v] = k end end\nL.load(\"en\")\nlocal leaks = {}\nfor key, txt in pairs(_G.__snap or {}) do\n  if zh[txt] then leaks[#leaks+1] = txt .. \"   [\" .. zh[txt] .. \"]\" end\nend\ntable.sort(leaks)\nL.load(prev)\nreturn { count = #leaks, sample = table.concat(leaks, \" ;; \"):sub(1, 700) }")));