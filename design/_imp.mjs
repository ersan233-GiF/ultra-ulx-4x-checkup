import { step } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/game.mjs';
/* Reload the two files that changed and watch for a load error. */
console.log("sv_import: " + JSON.stringify(await step("local ok, e = pcall(include, \"ulx/xgui/server/sv_import.lua\")\nreturn { ok = ok, err = ok and \"none\" or tostring(e) }")));
console.log("keys:      " + JSON.stringify(await step("local L = ULib.ulx_lang\nlocal out = {}\nfor _, k in ipairs({ \"import_done\", \"import_skipped\", \"import_detected\", \"lang_switched_label\", \"admin_maintenance_on\", \"admin_maintenance_off\" }) do\n  out[k] = L.T(k, 3)\nend\nreturn out")));
console.log("admin_ext: " + JSON.stringify(await step("local ok, e = pcall(include, \"ulx/modules/sh/admin_ext.lua\")\nreturn { ok = ok, err = ok and \"none\" or tostring(e) }")));
/* The import message through the live channel. */
console.log("send:      " + JSON.stringify(await step("local p = player.GetAll()[1] ULib.ulx_lang.keyedTsayColor(p, ULib.COLOR_SUCCESS, \"import_done\", 12) return { sent = true }")));