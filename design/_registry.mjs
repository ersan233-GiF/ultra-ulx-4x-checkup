import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 45000) => {
  const id = "F" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 300); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 45000);

console.log("registry: " + JSON.stringify(await cli("local n = 0\nfor _ in pairs(xgui._keyedText or {}) do n = n + 1 end\nreturn { registered = n, hasFn = type(xgui.refreshKeyedText) == \"function\", hasReg = type(xgui.registerKeyedText) == \"function\" }")));
console.log("show:     " + JSON.stringify(await cli("pcall(xgui.show) return { shown = true }")));
await sleep(3000);
console.log("after open: " + JSON.stringify(await cli("local n = 0\nfor _ in pairs(xgui._keyedText or {}) do n = n + 1 end\nreturn { registered = n }")));
console.log("refresh:  " + JSON.stringify(await cli("return { changed = xgui.refreshKeyedText() }")));