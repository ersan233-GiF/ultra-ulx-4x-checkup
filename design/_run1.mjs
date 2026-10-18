import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const id = "R" + Date.now().toString(36);
fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action: "client", payload: { action: "lua", payload: { code: "RunConsoleCommand(\"perf_close\") return 1" } } }), "utf8");
const f = path.join(outbox, id + ".json");
const t0 = Date.now();
while (Date.now() - t0 < 60000) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} console.log(raw.slice(0, 160)); break; } await sleep(200); }