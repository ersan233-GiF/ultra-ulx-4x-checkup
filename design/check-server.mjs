/**
 * check-server.mjs -- static server endpoint checks.
 *
 *   node design/check-server.mjs        # requires _server.mjs on port 18877
 *
 * A separate file because check.mjs runs over file:// and cannot reach the server.
 * Two bugs of the "parameter never arrives" kind already shipped through a green run:
 *   the timeline opts were dropped, so all three filters did nothing in the browser;
 *   the player sid was missing, so the detail page always reported no records.
 * check.mjs passed both times.
 */
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const BASE = 'http://127.0.0.1:18877';
const results = [];
function check(name, ok, detail) {
  if (typeof ok !== "boolean") { results.push({ name, ok: false, detail: "harness error: ok is not a boolean" }); return; }
  results.push({ name, ok: !!ok, detail: detail || "" });
}

async function get(qs) {
  const r = await fetch(BASE + "/__stats?" + qs, { cache: "no-store" });
  return r.json();
}

try {
  await fetch(BASE + "/__stamp");
} catch (e) {
  console.error("no server on " + BASE + "; start it with: node design/_server.mjs design 18877");
  process.exit(2);
}

/* 1. Options must arrive intact: each query key has to take effect. */
const tlAll = await get("kind=timeline");
/* Derive the filter value from the data instead of hardcoding "kill".
   The real database may contain no kill event at all, in which case the old
   assertion compared 22 against 0 and reported a false failure. */
const sampleEvt = (tlAll.events && tlAll.events[0] && tlAll.events[0].evt) || "join";
const tlKill = await get("kind=timeline&evt=" + encodeURIComponent(sampleEvt));
check("echo: no evt in req when timeline is unfiltered",
  tlAll.req && tlAll.req.evt === undefined, JSON.stringify(tlAll.req));
check("timeline: unfiltered returns rows", Array.isArray(tlAll.events) && tlAll.events.length > 0, "events=" + (tlAll.events || []).length);
check("timeline: evt filter narrows the result", Array.isArray(tlKill.events) && tlKill.events.length > 0 && tlKill.events.length <= tlAll.events.length,
  "all=" + (tlAll.events || []).length + " evt=" + sampleEvt + " -> " + (tlKill.events || []).length + " total=" + tlKill.total);
check("timeline: every filtered row matches the filter",
  Array.isArray(tlKill.events) && tlKill.events.length > 0 && tlKill.events.every(function (e) { return e.evt === sampleEvt; }),
  JSON.stringify((tlKill.events || []).slice(0, 3).map(function (e) { return e.evt; })));

/* 2. curve points must survive; filtering them as events empties the chart. */
const cv = await get("kind=curve&hours=24&bucket=3600");
check("curve: points present and non-empty", Array.isArray(cv.points) && cv.points.length > 0, "points=" + (cv.points || []).length);

/* 2b. curve hours and bucket must reach the server unchanged;
        selectable bucket size is an explicit requirement in section 3.5. */
const cv10 = await get("kind=curve&hours=720&bucket=600");
check("curve: hours and bucket pass through",
  cv10 && cv10.req && cv10.req.hours === 720 && cv10.req.bucket === 600,
  "req=" + JSON.stringify(cv10 && cv10.req));
check("curve: defaults do not overwrite the request",
  cv10 && cv10.req && cv10.req.bucket === 600, "req=" + JSON.stringify(cv10 && cv10.req));

/* 2c. players: the persisted list the picker needs. */
const pl = await get("kind=players&limit=5");
check("players: returns the persisted list with a real total",
  pl && Array.isArray(pl.players) && typeof pl.total === "number",
  "total=" + (pl && pl.total) + " n=" + ((pl && pl.players) || []).length);

/* 2d. timeline carries a real total, not just the page size. */
check("timeline: total is a real count, independent of limit",
  tlAll && typeof tlAll.total === "number" && tlAll.total >= (tlAll.events || []).length,
  "total=" + (tlAll && tlAll.total) + " page=" + ((tlAll && tlAll.events) || []).length);

/* 3. The player sid must pass through. */
const pd = await get("kind=player&sid=76561198866528219");
check("player: sid passes through and returns that player", pd && pd.sid === "76561198866528219" && Array.isArray(pd.recentSessions),
  "sid=" + (pd && pd.sid) + " sessions=" + ((pd && pd.recentSessions) || []).length);
const pdNone = await get("kind=player");
check("player: no sid means no guessing", !pdNone || pdNone.sid !== "76561198866528219", "sid=" + (pdNone && pdNone.sid));

/* 4. An unknown kind must not 500. */
const bad = await get("kind=definitely_not_a_kind");
check("unknown kind returns err or an empty object", bad !== null && typeof bad === "object", JSON.stringify(bad).slice(0, 60));


/* The dispatcher used to pass the options table where A.player expects a sid string, so
   every player query failed and fell back to a cached seed. Asserting that the two views
   of the same player agree is what makes that failure visible. */
const selfR = await get("kind=self");
const plR = await get("kind=player&sid=" + ((selfR && selfR.sid) || ""));
check("self and player must agree on the same sid",
  selfR && plR && selfR.player && plR.player &&
  Number(selfR.player.total_join) === Number(plR.player.total_join) &&
  Number(selfR.player.total_sec) === Number(plR.player.total_sec) &&
  Number(selfR.player.first_seen) === Number(plR.player.first_seen),
  "self join=" + (selfR && selfR.player && selfR.player.total_join) +
  " player join=" + (plR && plR.player && plR.player.total_join) +
  " stale=" + (plR && plR.stale));

/* A response that came from the cache is not live data and must be labelled. */
check("live responses are not served from cache", !(selfR && selfR.stale),
  "self stale=" + (selfR && selfR.stale));
/* Output */
/* Every language file must compile. A syntax error in one makes the whole dictionary empty
   and every string falls back to its key name, with nothing reported. See check-dict.mjs. */
try {
  execFileSync(process.execPath, [fileURLToPath(new URL("./check-dict.mjs", import.meta.url))], { stdio: "pipe" });
  check("dictionary files compile", true);
} catch (e) {
  const lines = String(e.stdout || e.message).split("\n").filter(function (l) { return l.indexOf("FAIL") >= 0; });
  check("dictionary files compile", false, lines.join(" | ").slice(0, 160));
}
/* The localized message channel: each sender write sequence must match the receiver read
   sequence. Three senders once wrote one boolean where the receiver read two and no gate
   caught it, because the syntax was valid and nothing errored. Contract in check-channel.mjs. */
try {
  execFileSync(process.execPath, [fileURLToPath(new URL("./check-channel.mjs", import.meta.url))], { stdio: "pipe" });
  check("channel field order", true);
} catch (e) {
  const lines = String(e.stdout || e.message).split("\n").filter(function (l) { return l.indexOf("FAIL") >= 0; });
  check("channel field order", false, lines.join(" | ").slice(0, 160));
}


const pass = results.filter(function (r) { return r.ok; }).length;
console.log("");
console.log("Ultra ULX server endpoint checks");
console.log("-".repeat(70));
results.forEach(function (r) { console.log((r.ok ? "  [OK]  " : "  [!!]  ") + r.name + (r.detail ? "   -> " + r.detail : "")); });
console.log("-".repeat(70));
console.log("  passed " + pass + " / " + results.length);
console.log("");
process.exit(pass === results.length ? 0 : 1);
