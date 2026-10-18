import { step, ensureGame, bridgeAlive } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
const g = await ensureGame();
console.log("game: " + JSON.stringify(g) + " alive=" + bridgeAlive());
const rl = await step("ulx.stats = nil local ok,err = pcall(include, \"ulx/modules/sv/stats.lua\") return { ok=ok, err=ok and \"none\" or tostring(err) }");
console.log("reload stats: " + JSON.stringify(rl));
const ra = await step("ulx.stats.api = nil local ok,err = pcall(include, \"ulx/modules/sv/stats_api.lua\") return { ok=ok, err=ok and \"none\" or tostring(err) }");
console.log("reload api:   " + JSON.stringify(ra));
console.log("LIKE escape:  " + JSON.stringify(await step("local ply = player.GetAll()[1]\nlocal qs = { \"b\", \"%\", \"_\", \"76561\" }\nlocal out = {}\nfor i = 1, #qs do\n  local d = ulx.stats.api.players(ply, { q = qs[i] })\n  out[#out + 1] = qs[i] .. \"=\" .. tostring(d and d.total)\nend\nreturn { r = table.concat(out, \" \") }")));
console.log("guard+total:  " + JSON.stringify(await step("local f = file.Read(\"ulx/modules/sv/stats.lua\", \"LUA\")\nif not f then return { err = \"cannot read stats.lua\" } end\nlocal hasGuard = f:find(\"if active%[sid%] then return end\", 1, false) ~= nil\nlocal esc = ulx.stats.api.players(player.GetAll()[1], { q = \"%\" })\nreturn { hasGuard = hasGuard, pctTotal = esc and esc.total }")));