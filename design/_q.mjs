import { step } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
const r = await step([
  'return {',
  '  hasTotal = tostring(ulx.stats.api.timeline) ~= "nil",',
  '  hasPlayers = type(ulx.stats.api.players) == "function",',
  '  tl = (function() local d = ulx.stats.api.timeline(player.GetAll()[1], { limit = 2 }) return d and tostring(d.total) or "nil" end)(),',
  '}',
].join("\n"));
console.log(JSON.stringify(r));