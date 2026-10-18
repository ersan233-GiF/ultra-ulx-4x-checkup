import { step } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
/* Reload the dictionary. language.lua itself refuses a second load, but the table it built at
   boot can be rebuilt from disk, which is what L.load does. */
console.log("reload: " + JSON.stringify(await step("local L = ULib.ulx_lang\nlocal ok, e = pcall(L.load, L.current or \"zh-cn\")\nreturn { ok = ok, err = ok and \"none\" or tostring(e), current = tostring(L.current) }")));
console.log("keys:   " + JSON.stringify(await step("local L = ULib.ulx_lang\nlocal out = {}\nfor _, k in ipairs({ \"import_done\", \"import_skipped\", \"import_detected\", \"lang_switched_label\" }) do\n  out[k] = L.T(k, 12)\nend\nreturn out")));
/* Live round trip of the import message. */
console.log("client: " + JSON.stringify(await step("local p = player.GetAll()[1]\nULib.ulx_lang.keyedTsayColor(p, ULib.COLOR_SUCCESS, \"import_done\", 12)\nreturn { sent = true }")));