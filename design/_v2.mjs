import { step, ensureGame } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
await ensureGame();
/* Reloading stats.lua replaces the ulx.stats table, so stats_export must be reloaded
   too or its S.export reference points at the stale table. */
console.log("stats:  " + JSON.stringify(await step("ulx.stats = nil local ok,err = pcall(include, \"ulx/modules/sv/stats.lua\") return { ok=ok, err=ok and \"none\" or tostring(err) }")));
console.log("export: " + JSON.stringify(await step("ulx.stats.export = nil local ok,err = pcall(include, \"ulx/modules/sv/stats_export.lua\") return { ok=ok, err=ok and \"none\" or tostring(err) }")));
console.log("api:    " + JSON.stringify(await step("ulx.stats.api = nil local ok,err = pcall(include, \"ulx/modules/sv/stats_api.lua\") return { ok=ok, err=ok and \"none\" or tostring(err) }")));
console.log("upsert type: " + JSON.stringify(await step("return { t = type(ulx.stats.upsertPlayer) }")));