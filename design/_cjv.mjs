import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 25000) => {
  const id = "W" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const srv = (code) => call("lua", { code });
const cli = (code) => call("client", { action: "lua", payload: { code } });

console.log("server reload: " + JSON.stringify(await srv("pcall(include, \"ulx/modules/sh/crouchjump.lua\") return { done = true }")));
console.log("client reload: " + JSON.stringify(await cli("local ok,e = pcall(include, \"ulx/modules/sh/crouchjump.lua\") return { ok = ok, err = ok and \"none\" or tostring(e) }")));
console.log("client hook:   " + JSON.stringify(await cli("local t = (hook.GetTable()[\"SetupMove\"] or {})\nlocal names = {} for k in pairs(t) do if tostring(k):find(\"CrouchJump\") then names[#names+1] = tostring(k) end end\nreturn { names = table.concat(names, \", \") }")));
/* The settings must reach the client now, not just the server. */
console.log("before:        " + JSON.stringify(await cli("local fn = (hook.GetTable()[\"SetupMove\"] or {})[\"ULXCrouchJumpClient\"]\nif type(fn) ~= \"function\" then return { err = \"client hook missing\" } end\nfor i = 1, 20 do local n, v = debug.getupvalue(fn, i) if n == \"cj\" and type(v) == \"table\" then return { active = tostring(v.active), multiplier = tostring(v.multiplier), unlock = tostring(v.unlock) } end end\nreturn { err = \"cj upvalue missing\" }")));
await srv("local p = player.GetAll()[1] pcall(ulx.crouchjump, p, { p }, 2.0, 1.5) return { done = true }");
await sleep(1500);
console.log("after enable:  " + JSON.stringify(await cli("local fn = (hook.GetTable()[\"SetupMove\"] or {})[\"ULXCrouchJumpClient\"]\nfor i = 1, 20 do local n, v = debug.getupvalue(fn, i) if n == \"cj\" and type(v) == \"table\" then return { active = tostring(v.active), multiplier = tostring(v.multiplier), unlock = tostring(v.unlock), crouchspeed = tostring(v.crouchspeed) } end end\nreturn { err = \"cj upvalue missing\" }")));
await srv("local p = player.GetAll()[1] pcall(ulx.uncrouchjump, p, { p }) return { done = true }");
await sleep(1500);
console.log("after disable: " + JSON.stringify(await cli("local fn = (hook.GetTable()[\"SetupMove\"] or {})[\"ULXCrouchJumpClient\"]\nfor i = 1, 20 do local n, v = debug.getupvalue(fn, i) if n == \"cj\" and type(v) == \"table\" then return { active = tostring(v.active), unlock = tostring(v.unlock) } end end\nreturn { err = \"missing\" }")));
/* Put it back on, since the user wants to play with it. */
await srv("local p = player.GetAll()[1] pcall(ulx.crouchjump, p, { p }, 2.0, 1.5) return { done = true }");
await sleep(800);
console.log("restored on:   " + JSON.stringify(await cli("local fn = (hook.GetTable()[\"SetupMove\"] or {})[\"ULXCrouchJumpClient\"]\nfor i = 1, 20 do local n, v = debug.getupvalue(fn, i) if n == \"cj\" and type(v) == \"table\" then return { active = tostring(v.active) } end end\nreturn { err = \"missing\" }")));