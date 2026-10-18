import fs from 'node:fs';
import path from 'node:path';
const gm = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const inbox = path.join(gm, "data", "dsh_bridge", "inbox");
const outbox = path.join(gm, "data", "dsh_bridge", "outbox");
const call = async (action, payload, t = 30000) => {
  const id = "K" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  fs.writeFileSync(path.join(inbox, id + ".json"), JSON.stringify({ id, action, payload }), "utf8");
  const f = path.join(outbox, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fs.existsSync(f)) { const raw = fs.readFileSync(f, "utf8"); try { fs.unlinkSync(f); } catch {} try { const j = JSON.parse(raw); return j.data ? j.data.result : j; } catch { return raw.slice(0, 200); } } await sleep(200); }
  return "__TIMEOUT__";
};
const cli = (code) => call("client", { action: "lua", payload: { code } }, 40000);

console.log("markers: " + JSON.stringify(await cli("local L = ULib.ulx_lang\nlocal saved = L.current\nlocal out = {}\nfor _, lang in ipairs({ \"en\", \"zh-cn\", \"ru\", \"lzh\" }) do\n  L.switch(lang)\n  out[lang] = {\n    q  = L.T(\"user_userallow_log\", \"Admin\", \"Bob\", \"ulx kick\"),\n    ix = L.T(\"fun_whip_log\", \"Admin\", \"Bob\", 5, 3, 10),\n    f  = L.T(\"cj_enable_log\", \"Admin\", \"Bob\", 2.5, 1.5),\n    d  = L.T(\"chat_time_cd\", 30),\n    on = L.T(\"coord_on\", \"Bob\"),\n  }\nend\nL.switch(saved)\nreturn out")));