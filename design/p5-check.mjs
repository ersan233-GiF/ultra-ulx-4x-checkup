/**
 * p5-check.mjs -- P5 (export, retention, archive) checks against the live game.
 *
 *   node design/p5-check.mjs        # requires GMod running with zz_dsh_bridge loaded
 *
 * Why every step is a separate short Lua call:
 *   A 90 line self test sent as one action wrote its export file and then hung the
 *   game: server ping timed out and status.json stopped advancing. Splitting the same
 *   steps into single calls passed 15/15 at about 200ms each. The specific construct was
 *   never isolated, so the rule is empirical: keep Lua sent to the game short.
 *
 * This complements the existing rule against unbounded loops.
 */
import fs from 'node:fs';
import path from 'node:path';

const BRIDGE = 'E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge';
const INBOX = path.join(BRIDGE, 'inbox');
const OUTBOX = path.join(BRIDGE, 'outbox');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!fs.existsSync(INBOX)) { console.error("bridge directory missing; is the game running?"); process.exit(1); }

/** One short Lua call with a short timeout. */
async function step(name, code, timeoutMs = 15000) {
  const id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  fs.writeFileSync(path.join(INBOX, id + ".json"), JSON.stringify({ id, action: "lua", payload: { code } }), "utf8");
  const f = path.join(OUTBOX, id + ".json");
  const t0 = Date.now();
  let res = null;
  while (Date.now() - t0 < timeoutMs) {
    if (fs.existsSync(f)) {
      const raw = fs.readFileSync(f, "utf8");
      try { fs.unlinkSync(f); } catch {}
      try { res = (JSON.parse(raw).data || {}).result; } catch { res = { __bad: raw.slice(0, 120) }; }
      break;
    }
    await sleep(200);
  }
  const ms = Date.now() - t0;
  const hung = res === null;
  console.log("  " + (hung ? "[HUNG] " : "[OK]   ") + String(name).padEnd(30) + String(ms).padStart(6) + "ms  " + String(JSON.stringify(res)).slice(0, 110));
  return { ok: !hung, res, ms };
}

const results = [];
const T = (name, cond, detail) => { results.push({ name, ok: !!cond }); if (!cond) console.log("        !! " + name + "  " + detail); };

/* Pre-flight: probe liveness before starting.
   Without it a dead bridge costs 15 seconds per step; measured 3 minutes wasted. */
const preflight = await step("pre-flight probe", "return { alive = true }", 6000);
if (!preflight.ok) {
  console.error("");
  console.error("bridge not responding: game not running, hung, or zz_dsh_bridge not loaded.");
  console.error("Check whether status.json is still being rewritten every second.");
  process.exit(3);
}

console.log("P5 live checks (one short call per step)");
console.log("-".repeat(74));

const s1 = await step("P5 module loaded", 'local E=ulx.stats and ulx.stats.export return { has=type(E)=="table", v=E and E.VERSION }');
T("P5 module loaded", s1.res && s1.res.has, JSON.stringify(s1.res));

await step("clear test rows", 'sql.Query("DELETE FROM ulx_events WHERE evt=\'P5TEST\' OR evt=\'P5OLD\'") return { ok = true }');

await step("insert 5 rows with comma and quote", [
  /* The detail value deliberately contains a comma, a double quote and non-ASCII
     characters: that is the CSV escaping and encoding round trip under test. */
  'for i=1,5 do ulx.stats.push({ evt="P5TEST", actor="TEST", actor_n="row"..i, detail={ note = i==1 and \'带,逗号 和 "引号"\' or ("n"..i) } }) end',
  "ulx.stats.flush()",
  'return { n = tonumber(sql.QueryValue("SELECT COUNT(*) FROM ulx_events WHERE evt=\'P5TEST\'")) or 0 }',
].join("\n"));
const s3 = await step("event row count", 'return { n = tonumber(sql.QueryValue("SELECT COUNT(*) FROM ulx_events")) or 0 }');

const pre = await step("record existing export files", 'local l=ulx.stats.export.list() local n={} for i=1,#l do n[#n+1]=l[i].name end return { names = table.concat(n, "|") }');
const before = String((pre.res && pre.res.names) || "").split("|").filter(Boolean);
const s4 = await step("export whole table", 'return ulx.stats.export.table("ulx_events")', 25000);
T("export reports ok with rows", s4.res && s4.res.ok && s4.res.rows > 0, JSON.stringify(s4.res));

const s5 = await step("read the file back", [
  "local l=ulx.stats.export.list()",
  "local last=l[#l]",
  'if not last then return { err="no file" } end',
  'local c=file.Read(ulx.stats.export.DIR.."/"..last.name, "DATA")',
  'return { name=last.name, len = c and #c, first = c and c:match("^([^\\n]*)"), quoted = c and c:find(\'""\') ~= nil }',
].join("\n"));
T("file readable and first line is the header", s5.res && s5.res.first === "id,ts,map,evt,actor,actor_n,target,target_n,detail", JSON.stringify(s5.res));
T("CSV doubles embedded quotes", s5.res && s5.res.quoted === true, JSON.stringify(s5.res));

const s6 = await step("remove rejects traversal", 'local E=ulx.stats.export return { a=E.remove("../evil.csv"), b=E.remove("x.txt") }');
T("remove rejects ../ and non-csv", s6.res && s6.res.a === false && s6.res.b === false, JSON.stringify(s6.res));

await step("insert 3 rows dated 200 days ago", [
  "local old = os.time() - 200*86400",
  'for i=1,3 do sql.Query(string.format("INSERT INTO ulx_events(ts,map,evt,actor,actor_n,detail) VALUES(%d,\'gm_construct\',\'P5OLD\',\'T\',\'\',\'\')", old+i)) end',
  'return { n = tonumber(sql.QueryValue("SELECT COUNT(*) FROM ulx_events WHERE evt=\'P5OLD\'")) or 0 }',
].join("\n"));

const s7 = await step("archive with before and delete", 'local cut=os.time()-90*86400 return ulx.stats.export.table("ulx_events",{before=cut,delete=true})', 25000);
T("archive exported the old rows", s7.res && s7.res.ok && s7.res.rows >= 3, JSON.stringify(s7.res));

const s8 = await step("old rows removed after archive", 'return { n = tonumber(sql.QueryValue("SELECT COUNT(*) FROM ulx_events WHERE evt=\'P5OLD\'")) or 0 }');
T("old rows are gone after archive", s8.res && s8.res.n === 0, JSON.stringify(s8.res));


/* The two changes in stats.lua had no assertion at all. A zero delta upsert must not
   move any accumulator, and S.config() must actually be reachable and readable. */
const jr = await step("join with zero delta", "local S = \"76561190000000999\"\nlocal U = ulx.stats.upsertPlayer\nif type(U) ~= \"function\" then return { err = \"upsertPlayer not exported\" } end\nlocal key = sql.SQLStr(S)\nsql.Query(\"DELETE FROM ulx_players WHERE sid=\" .. key)\nU(S, \"T\", 100, 1, 2, 1, 5)\nsql.Query(\"UPDATE ulx_players SET first_seen = 1000 WHERE sid=\" .. key)\nlocal a = sql.QueryRow(\"SELECT * FROM ulx_players WHERE sid=\" .. key)\nU(S, \"T\", 0, 0, 0, 0, 0)\nlocal b = sql.QueryRow(\"SELECT * FROM ulx_players WHERE sid=\" .. key)\nlocal d = {\n  sec = tonumber(b.total_sec) - tonumber(a.total_sec),\n  join = tonumber(b.total_join) - tonumber(a.total_join),\n  firstSame = a.first_seen == b.first_seen,\n  lastMoved = tonumber(b.last_seen) >= tonumber(a.last_seen),\n}\nsql.Query(\"DELETE FROM ulx_players WHERE sid=\" .. key)\nreturn d");
T("zero delta upsert leaves sec and join unchanged",
  jr.res && jr.res.sec === 0 && jr.res.join === 0, JSON.stringify(jr.res));
T("zero delta upsert keeps first_seen and advances last_seen",
  jr.res && jr.res.firstSame === true && jr.res.lastMoved === true, JSON.stringify(jr.res));

const cfg = await step("read S.config()", "local c = ulx.stats.config\nif type(c) ~= \"function\" then return { err = \"S.config missing\" } end\nlocal v = c()\nreturn { keep = tonumber(v.keep_days), isCopy = v ~= nil }");
T("S.config returns keep_days", cfg.res && typeof cfg.res.keep === "number", JSON.stringify(cfg.res));
const s9 = await step("prune(0) skips", "return ulx.stats.export.prune(0)");
T("keep_days=0 keeps everything", s9.res && s9.res.ok && s9.res.skipped === "keep_forever", JSON.stringify(s9.res));

const s10 = await step("timers registered", 'return { prune = timer.Exists("ULXStats.Prune"), flush = timer.Exists("ULXStats.Flush"), sample = timer.Exists("ULXStats.Sample") }');
T("all three timers exist", s10.res && s10.res.prune && s10.res.flush && s10.res.sample, JSON.stringify(s10.res));

/* Cleanup */
const keep = before.slice();
const s11 = await step("clear test rows", [
  'sql.Query("DELETE FROM ulx_events WHERE evt=\'P5TEST\' OR evt=\'P5OLD\'")',
  'return { left = tonumber(sql.QueryValue("SELECT COUNT(*) FROM ulx_events WHERE evt=\'P5TEST\' OR evt=\'P5OLD\'")) or 0 }',
].join("\n"));

/* Delete only the CSV files this run created.
   An earlier version wiped the whole export directory, destroying real archives. */
const s11b = await step("delete only newly created CSV", [
  "local E = ulx.stats.export",
  "local keep = {" + keep.map(function (n) { return JSON.stringify(n); }).join(",") + "}",
  "local killed = 0",
  "local l = E.list()",
  "for i = 1, #l do",
  "  local isNew = true",
  "  for j = 1, #keep do if keep[j] == l[i].name then isNew = false end end",
  "  if isNew then E.remove(l[i].name) killed = killed + 1 end",
  "end",
  "return { killed = killed, left = #E.list() }",
].join("\n"));
const s11c = await step("pre-existing archives survive", 'return { n = #ulx.stats.export.list() }');
T("cleanup removed only new files", s11c.res && s11c.res.n === keep.length, "before=" + keep.length + " left=" + (s11c.res && s11c.res.n));
T("test rows removed", s11.res && s11.res.left === 0, JSON.stringify(s11.res));

/* Is the game still responsive? */
const alive = await step("final liveness probe", "return { alive = true }", 8000);
T("game still responds, not hung", alive.ok, "a timeout here means the game hung");

const pass = results.filter((r) => r.ok).length;
console.log("-".repeat(74));
console.log("  passed " + pass + " / " + results.length);
console.log("");
process.exit(pass === results.length ? 0 : 1);
