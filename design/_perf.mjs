import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 60000) => {
  const id = "P" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 60000);
console.log("a closed baseline: " + JSON.stringify(await cli("RunConsoleCommand(\"perf_off\") return 1")));
await sleep(7000);
console.log("b panel open:      " + JSON.stringify(await cli("RunConsoleCommand(\"perf_open\") return 1")));
await sleep(10000);
console.log("c after close:     " + JSON.stringify(await cli("RunConsoleCommand(\"perf_close\") return 1")));
await sleep(8000);
console.log("memory:            " + JSON.stringify(await cli("return { lua = math.Round(collectgarbage(\"count\")), fps = math.Round(1 / FrameTime(), 1) }")));