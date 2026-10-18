import { step } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
const code = [
  'if not ulx.stats or not ulx.stats.api then return { err = "P2 not loaded" } end',
  'local A = ulx.stats.api',
  'local ply = player.GetAll()[1]',
  'local kind = "timeline"',
  'local opts = {"limit":5}',
  'local h = ({ self = A.self, online = A.online, players = A.players, timeline = A.timeline, curve = A.curve, counters = A.counters, player = A.player })[kind]',
  'if not h then return { err = "unknown query" } end',
  'local ok, d, e = pcall(h, ply, opts)',
  'if not ok then return { err = tostring(d) } end',
  'if d == nil then return { err = e or "no data" } end',
  'return { ok = true, hasTotal = d.total ~= nil, total = d.total, n = #d.events }',
].join("\n");
console.log("timeline via server-style call: " + JSON.stringify(await step(code)));
const p = await step('local A = ulx.stats.api local d,e = A.players(player.GetAll()[1], { limit = 5 }) if not d then return { err = e } end return { total = d.total, n = #d.players }');
console.log("players via api: " + JSON.stringify(p));