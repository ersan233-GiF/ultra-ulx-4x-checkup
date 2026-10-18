import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const id = "C" + Date.now().toString(36);
fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action: "client", payload: { action: "lua", payload: { code: "RunConsoleCommand(\"cef_probe\") return 1" } } }), "utf8");
const f = path.join(outbox, id + ".json");
const t0 = Date.now();
while (Date.now() - t0 < 40000) { if (fs.existsSync(f)) { try { fs.unlinkSync(f); } catch {} console.log("probe launched"); break; } await sleep(300); }