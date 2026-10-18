/**
 * dump-vgui.mjs -- export the stock ULX panel tree from a running GMod.
 *
 *   node design/dump-vgui.mjs      # requires GMod running with zz_dsh_bridge
 *   node design/export-vgui.mjs    # then build the browser viewable HTML
 *
 * Three traps, all of them hit the hard way:
 *
 * 1. Concatenated Lua fragments need a trailing newline. A FIND block ends with end,
 *    so joining the next fragment produces endif, the whole chunk fails to compile and
 *    the bridge returns empty without an error.
 * 2. The settings page holds a second DPropertySheet. vgui.GetAll order is not defined,
 *    so identify the sheet by the tab name it contains.
 * 3. Switching tabs leaves the old panel visible, so pick the content panel by name
 *
 *    rather than by visibility. Also: never send an unbounded loop, single threaded.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const BRIDGE = 'E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge';
const INBOX = path.join(BRIDGE, 'inbox');
const OUTBOX = path.join(BRIDGE, 'outbox');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!fs.existsSync(INBOX)) {
  console.error("bridge directory not found: " + INBOX);
  process.exit(1);
}

async function call(action, payload, timeoutMs = 25000) {
  const id = "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  fs.writeFileSync(path.join(INBOX, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(OUTBOX, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fs.existsSync(f)) {
      const raw = fs.readFileSync(f, "utf8");
      try { fs.unlinkSync(f); } catch {}
      try { return JSON.parse(raw); } catch { return { __bad: raw.slice(0, 200) }; }
    }
    await sleep(150);
  }
  return { __timeout: true };
}
const cli = (a, p, t) => call("client", { action: a, payload: p }, t);
const arr = (v) => Array.isArray(v) ? v : (v && typeof v === "object" ? Object.values(v) : []);
const L = (lines) => lines.join("\n");

/* Find the sheet by tab name, because the settings page holds a second DPropertySheet. */
const FIND = L([
  "local all = vgui.GetAll()",
  "local sheet, root = nil, nil",
  "for i = 1, #all do",
  "  local p = all[i]",
  "  local ok, nm = pcall(function() return p:GetName() end)",
  "  local ok2, cls = pcall(function() return p:GetClassName() end)",
  '  if ok and nm == "DPropertySheet" and p.Items then',
  "    for j = 1, #p.Items do",
  '      if tostring(p.Items[j].Name) == "命令" then sheet = p end',
  "    end",
  "  end",
  '  if ok and ok2 and nm == "xlib_Panel" and cls == "LuaEditablePanel" then root = p end',
  "end",
]) + "\n";   /* The newline is required or this glues to the next fragment as endif */

const SWITCH = (tab) => FIND + L([
  "if not IsValid(sheet) then return { ok = false } end",
  "local want = " + JSON.stringify(tab),
  "for i = 1, #sheet.Items do",
  "  if tostring(sheet.Items[i].Name) == want then sheet.Items[i].Tab:DoClick() return { ok = true } end",
  "end",
  "return { ok = false }",
]);

/* Take the content panel by name; the old one stays visible so visibility is unreliable. */
const SNAP = (tab) => FIND + L([
  "if not IsValid(sheet) or not IsValid(root) then return { count = 0, nodes = {} } end",
  "local want = " + JSON.stringify(tab),
  "local content = nil",
  "for i = 1, #sheet.Items do",
  "  if tostring(sheet.Items[i].Name) == want then content = sheet.Items[i].Panel break end",
  "end",
  "if not IsValid(content) then return { count = 0, nodes = {} } end",
  "local rx, ry = root:LocalToScreen(0, 0)",
  "local out = {}",
  "local MAXD = 10",
  "local function walk(p, d)",
  "  if d > MAXD then return end",
  "  if not p:IsVisible() then return end",
  "  local w, h = p:GetWide(), p:GetTall()",
  "  if w > 0 and h > 0 then",
  "    local sx, sy = p:LocalToScreen(0, 0)",
  "    local e = { x = sx - rx, y = sy - ry, w = w, h = h, c = p:GetClassName() }",
  '    if type(p.GetText) == "function" then local ok, t = pcall(function() return p:GetText() end) if ok and type(t) == "string" and t ~= "" then e.t = t end end',
  '    if type(p.GetFont) == "function" then local ok, f = pcall(function() return p:GetFont() end) if ok and f then e.f = tostring(f) end end',
  "    table.insert(out, e)",
  "  end",
  "  local kk = p:GetChildren()",
  "  if kk then for j = 1, #kk do walk(kk[j], d + 1) end end",
  "end",
  "walk(root, 0)",
  "local packed = {}",
  "for i = 1, #out do packed[i] = out[i] end",
  "return { nodes = packed, count = #out }",
]);

const ping = await call("ping", {}, 8000);
if (ping.__timeout) { console.error("bridge not responding; is the game running?"); process.exit(1); }
console.log("bridge 在线: " + ping.data.map);

/* Open the menu only when it is hidden: the command toggles, so calling it blindly closes */
const VIS = L([
  "local all = vgui.GetAll()",
  "local root = nil",
  "for i = 1, #all do",
  "  local p = all[i]",
  "  local ok, nm = pcall(function() return p:GetName() end)",
  "  local ok2, cls = pcall(function() return p:GetClassName() end)",
  '  if ok and ok2 and nm == "xlib_Panel" and cls == "LuaEditablePanel" then root = p end',
  "end",
  "return { vis = IsValid(root) and root:IsVisible() or false }",
]);
const vis = await cli("lua", { code: VIS }, 12000);
if (!(vis.data && vis.data.result && vis.data.result.vis)) {
  console.log("menu hidden, opening it");
  await cli("console", { cmd: "ulx menu" }, 12000);
  await sleep(2500);
}

const TABS = ["命令", "用户组", "地图", "设置", "封禁", "道具"];
const out = {};
for (const tab of TABS) {
  const sw = await cli("lua", { code: SWITCH(tab) }, 20000);
  await sleep(1300);
  const snap = await cli("lua", { code: SNAP(tab) }, 30000);
  const nodes = arr(snap.data && snap.data.result ? snap.data.result.nodes : []);
  out[tab] = nodes;
  const ok = sw.data && sw.data.result && sw.data.result.ok;
  console.log(tab.padEnd(6) + " switch=" + (ok ? "y" : "n") + " nodes=" + String(nodes.length).padStart(4));
}

if (!TABS.every((t) => out[t].length > 0)) {
  console.error("\nsome tab came back empty; not overwriting the existing dump");
  process.exit(2);
}
const dst = path.join(DIR, "ulx-vgui-tabs.json");
fs.writeFileSync(dst, JSON.stringify(out, null, 1), "utf8");
console.log("\nsaved " + dst + "  " + fs.statSync(dst).size + " bytes");
console.log("next: node design/export-vgui.mjs");
