import { step } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
/* Reproduce exactly what _server.mjs queryLua sends for kind=player. */
const code = [
  'if not ulx.stats or not ulx.stats.api then return { err = "P2 not loaded" } end',
  'local A = ulx.stats.api',
  'local ply = player.GetAll()[1]',
  'local kind = "player"',
  'local opts = {sid = "76561198866528219"}',
  'local h = ({ self = A.self, online = A.online, players = A.players, timeline = A.timeline, curve = A.curve, counters = A.counters, player = A.player })[kind]',
  'if not h then return { err = "unknown query" } end',
  'local ok, d, e = pcall(h, ply, opts.sid)',
  'if not ok then return { err = "pcall: " .. tostring(d) } end',
  'if d == nil then return { err = tostring(e) } end',
  'return { ok = true, first = tostring(d.player and d.player.first_seen), sec = tostring(d.player and d.player.total_sec) }',
].join("\n");
console.log("player: " + JSON.stringify(await step(code)));
/* How does queryLua pass opts? It passes the whole table. Check that path too. */
const code2 = code.replace('h, ply, opts.sid', 'h, ply, opts');
console.log("player with opts table: " + JSON.stringify(await step(code2)));
/* And what does the API see for sid? */
console.log("sid types: " + JSON.stringify(await step([
  'local ply = player.GetAll()[1]',
  'return { self = ply:SteamID64(), admin = ply:IsAdmin(), super = ply:IsSuperAdmin() }',
].join("\n"))));