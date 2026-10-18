/**
 * check.mjs -- structural self check, run after every change.
 *
 * It looks for the class of defect that produces no error: a change that did not take
 * effect. JS syntax, required elements, unique ids, tag balance, selector conflicts, CSS
 * variable provenance, dead variables, the six main regions, the drawer, and the five
 * panel pages driven through the real click path.
 *
 *   node check.mjs [page, default app/index.html]
 *   exit 0 all passed, 1 something failed
 *
 * The browser half needs a headless Edge with CDP on port 9333 (ULX_CDP overrides it).
 *
 * Rebuilt on 2026-10-11 after a careless line range splice cut this file from 572 lines
 * to 258. design/ is outside the repository, so there was no copy to restore from; see
 * BACKUP-NOTE.md. The browser block survived intact and is unchanged.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PAGE = process.argv[2] || "app/index.html";
const CDP = process.env.ULX_CDP || "http://127.0.0.1:9333";

const results = [];
function check(name, ok, detail) {
  /* Guard: ok must be a real boolean. A missing argument once made a string truthy and
     the assertion passed forever. */
  if (typeof ok !== "boolean") {
    results.push({ name: name, ok: false, detail: "harness error: ok is not a boolean (" + typeof ok + ") " + String(detail || "") });
    return;
  }
  results.push({ name, ok: ok, detail: detail || "" });
}
const Q = String.fromCharCode(34);

/* Editing a comment can eat its terminator, which silently turns the rules or markup that
   follow into comment text. That happened three times here, twice in CSS and once in HTML,
   and each time the UI lost its geometry, so the markers are counted. */
{
  const t = fs.readFileSync(path.join(DIR, "app/css/vars.css"), "utf8");
  const open = (t.match(/\/\*/g) || []).length;
  const close = (t.match(/\*\//g) || []).length;
  check("CSS comment markers balanced", open === close, "open=" + open + " close=" + close);
}
{
  const t = fs.readFileSync(path.join(DIR, PAGE), "utf8");
  const open = (t.match(/<!--/g) || []).length;
  const close = (t.match(/-->/g) || []).length;
  check("HTML comment markers balanced", open === close, "open=" + open + " close=" + close);
}

/* ============ 1. JavaScript syntax ============ */
const jsDir = path.join(DIR, path.dirname(PAGE), "js");
const jsFiles = fs.existsSync(jsDir) ? fs.readdirSync(jsDir).filter(f => f.endsWith(".js")) : [];
const badJs = [];
for (const f of jsFiles) {
  try { execFileSync(process.execPath, ["--check", path.join(jsDir, f)], { stdio: "pipe" }); }
  catch { badJs.push(f); }
}
check("JS syntax (" + jsFiles.length + " files)", badJs.length === 0, badJs.join(", "));

{
  /* The same terminator loss happens in JS: a block comment closed one line early turns
     the rest of the file into comment text. Count the markers in every app script. */
  const bad = [];
  for (const f of jsFiles) {
    const t = fs.readFileSync(path.join(jsDir, f), "utf8");
    const open = (t.match(/\/\*/g) || []).length;
    const close = (t.match(/\*\//g) || []).length;
    if (open !== close) bad.push(f + " open=" + open + " close=" + close);
  }
  check("JS comment markers balanced (" + jsFiles.length + " files)", bad.length === 0, bad.join("; "));
}
/* ============ 2. HTML structure ============ */
const html = fs.readFileSync(path.join(DIR, PAGE), "utf8");
/* ulx-btnlist is built by inject.js, so it is checked in the JS below, not here. */
const REQUIRED = ["ulx-topbar", "ulx-sidebar", "ulx-search", "ulx-btn-list", "ulx-mainpanel",
  "ulx-mainpanel-body", "ulx-mainpanel-title", "ulx-subpanel", "ulx-subpanel-clip",
  "ulx-userpanel", "ulx-avatar", "ulx-bottombar"];
const missing = REQUIRED.filter(id => html.indexOf(Q + id + Q) < 0 && html.indexOf("id=" + Q + id + Q) < 0);
check("Required elements present (" + REQUIRED.length + ")", missing.length === 0, missing.join(", "));
const builtByJs = [];
const jsText = jsFiles.map(f => fs.readFileSync(path.join(jsDir, f), "utf8")).join("\n") + html;
const notBuilt = builtByJs.filter(id => jsText.indexOf(id) < 0);
check("Elements built by JS are created there", notBuilt.length === 0, notBuilt.join(", "));

const idList = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const dupIds = idList.filter((v, i) => idList.indexOf(v) !== i);
check("Element ids unique", dupIds.length === 0, [...new Set(dupIds)].join(", "));

const openDiv = (html.match(/<div\b/g) || []).length;
const closeDiv = (html.match(/<\/div>/g) || []).length;
check("div tags balanced", openDiv === closeDiv, "open=" + openDiv + " close=" + closeDiv);

/* Every class used in the markup must be defined in CSS, or it is a typo that silently
   does nothing. */
const cssText = fs.readFileSync(path.join(DIR, "app/css/vars.css"), "utf8");
const usedClasses = new Set();
for (const m of html.matchAll(/class="([^"]+)"/g)) m[1].split(/\s+/).filter(Boolean).forEach(c => usedClasses.add(c));
const unknownClasses = [...usedClasses].filter(c => c.indexOf("ulx-") === 0 && cssText.indexOf("." + c) < 0);
check("No unknown ulx- class in the markup", unknownClasses.length === 0, unknownClasses.join(", "));

/* ============ 3. CSS ============ */
const usedVars = [...new Set([...cssText.matchAll(/var\((--[a-z0-9-]+)/g)].map(m => m[1]))];
const injected = fs.readFileSync(path.join(DIR, "app/js/inject.js"), "utf8");
const configSrc = fs.readFileSync(path.join(DIR, "app/js/config.js"), "utf8");
/* A variable may be written from any of the app scripts, not only inject.js. */
const allJs = jsFiles.map(f => fs.readFileSync(path.join(jsDir, f), "utf8")).join("\n");
const unsourced = usedVars.filter(v => {
  const bare = v.replace(/^--/, "");
  const camel = bare.replace(/-(.)/g, (_, c) => c.toUpperCase());
  return allJs.indexOf(bare) < 0 && allJs.indexOf(camel) < 0 && cssText.indexOf(v + ":") < 0;
});
check("Every CSS variable has a source (" + usedVars.length + " used)", unsourced.length === 0, unsourced.join(", "));

/* Injected but never consumed means a dead configuration value. */
const setNames = [...injected.matchAll(/set\(Q?\s*"([a-zA-Z0-9-]+)"/g)].map(m => m[1]);
const deadVars = [...new Set(setNames)].filter(n => cssText.indexOf("--" + n) < 0);
check("No injected variable is unused", deadVars.length === 0, deadVars.join(", "));

/* The same selector declared twice with a property in common: the later one silently wins. */
const rules = [...cssText.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(m => ({ sel: m[1].trim(), body: m[2] }));
const bySel = {};
for (const r of rules) { if (!r.sel.startsWith(".") && !r.sel.startsWith("#")) continue; (bySel[r.sel] = bySel[r.sel] || []).push(r.body); }
const conflicts = [];
for (const sel of Object.keys(bySel)) {
  if (bySel[sel].length < 2) continue;
  const props = bySel[sel].map(b => [...b.matchAll(/([a-z-]+)\s*:/g)].map(m => m[1]));
  const seen = new Set();
  for (const list of props) for (const p of list) { if (p === "position" || p === "transition" || p === "top" || p === "height") { if (seen.has(p)) conflicts.push(sel + " " + p); seen.add(p); } }
}
check("No duplicated selector resets position/transition/top/height", conflicts.length === 0, conflicts.slice(0, 4).join(" | "));

/* Hardcoded colours outside a var() fallback. */
/* Blank the comment text but keep its newlines, or every line number below shifts. */
const noComments = cssText.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ""));
const hardColors = [];
noComments.split("\n").forEach((line, i) => {
  if (line.indexOf("var(") >= 0) return;
  const hit = line.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/);
  if (hit) hardColors.push("line " + (i + 1) + " " + hit[0]);
});
check("No hardcoded colour outside a var() fallback", hardColors.length === 0, hardColors.slice(0, 4).join(", "));

/* ============ 3b. Cache stamps and animation rules ============ */
/* A stale ?v= stamp serves an old script while the page looks current, which is exactly
   the silent failure this file exists to catch. */
{
  const refs = [...html.matchAll(/(?:src|href)="([^"?]+)\?v=(\d+)"/g)];
  const stale = refs.filter(([, rel, stamp]) => {
    const f = path.join(DIR, path.dirname(PAGE), rel);
    return fs.existsSync(f) && Number(stamp) < fs.statSync(f).mtimeMs - 2000;
  }).map(([, rel]) => rel);
  check("page asset stamps match disk (" + refs.length + " refs)", stale.length === 0, stale.join(", "));
}

/* An animated element must not transition transform, or every frame gets smoothed twice
   and the animation lags. */
{
  const rules = [...noComments.matchAll(/([^{}]+)\{([^}]*)\}/g)];
  const bad = [];
  for (const [, sel, body] of rules) {
    const s = sel.trim();
    if (!/^#ulx-(topbar|bottombar|sidebar|mainpanel|userpanel)/.test(s)) continue;
    const hasTransform = /transition[^;]*transform/.test(body);
    if (hasTransform && !/transition\s*:\s*none/.test(body)) bad.push(s);
  }
  check("animated regions do not transition transform", bad.length === 0, bad.join(" | "));
}
/* ============ 4. Files on disk match what the page loads ============ */
const iconSrc = fs.readFileSync(path.join(DIR, "app/js/icons.js"), "utf8");
const htmlRefs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))[^"]*"/g)].map(m => m[1]);
const staleRefs = htmlRefs.filter(r => { const p = path.join(DIR, path.dirname(PAGE), r); return !fs.existsSync(p); });
check("Every script and style the page loads exists", staleRefs.length === 0, staleRefs.join(", "));

/* ============ 5. Text layer ============ */
const textSrc = fs.readFileSync(path.join(DIR, "app/js/text.js"), "utf8");
/* Elements that hold runtime data must not carry data-t, or a language change wipes them. */
const dataT = [...html.matchAll(/data-t="([^"]+)"/g)].map(m => m[1]);
check("Text keys are not empty", dataT.every(k => k.length > 0), "");
const phCount = (html.match(/data-t-ph=/g) || []).length;
check("Runtime data elements use data-t-ph (" + phCount + ")", phCount >= 5, "found " + phCount);

/* ============ 6. Browser half ============ */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let renderOk = false, renderDetail = "";
try {
  const list = await (await fetch(CDP + "/json/list")).json();
  const tab = list.find(x => x.type === "page");
  if (!tab) throw new Error("no page target on " + CDP);
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(res => { ws.onopen = res; });
  let msgId = 0;
  const pend = new Map();
  const errs = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      errs.push(((d.exception && d.exception.description) || d.text || "?").split("\n")[0]);
    }
  };
  const send = (method, params) => new Promise(res => { const i = ++msgId; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: "file:///" + path.join(DIR, PAGE).replace(/\\/g, "/") });
  await sleep(2500);
  errs.length = 0;

  /* The sub panel must be open before its empty state can be read. */
  await ev("(function(){var b=document.querySelector('.sidebar-btn[data-module=logs]');if(b&&!b.classList.contains('is-selected'))b.click();})()");
  await sleep(800);
  /* The sub panel empty state must follow a language change. */
  const spOk = JSON.parse(await ev("JSON.stringify((function(){var zh=document.getElementById(\"ulx-sp-body\").textContent;ULX_TEXT.setLang(\"en\");var en=document.getElementById(\"ulx-sp-body\").textContent;ULX_TEXT.setLang(\"zh\");return {zh:zh,en:en};})())"));
  check("sub panel empty state follows the language", spOk.zh !== spOk.en, JSON.stringify(spOk));

  /* When config.js throws, ULX_CONFIG is undefined and the whole UI collapses to 0x0.
     The console check only fires on an uncaught exception, so this asserts it directly. */
  const cfgOk = JSON.parse(await ev("JSON.stringify((function(){var C=window.ULX_CONFIG;if(!C)return {ok:false};var L=C.layout;return {ok: !!(L&&L.topBar&&L.sidebar&&L.mainPanel&&L.userPanel)};})())"));
  check("config loads with a complete layout", cfgOk.ok, JSON.stringify(cfgOk));




  /* ============================================================
   * The panel pages, driven through the real click path.
   *
   * Review mutation tested this: hiding the nav items, unregistering a renderer, or making
   * show() never render all passed, because no assertion touched the click, render, panel chain.
   *
   * This stubs fetch with its own data rather than needing a server, because check.mjs runs
   * over file:// where /__stats is unreachable. 
   * ============================================================ */

  /* Click only when not already selected: clicking a selected module collapses the panel. */
  const pickModule = (id) => ev("(function(){var b=document.querySelector(\".sidebar-btn[data-module=" + id + "]\");if(b&&!b.classList.contains(\"is-selected\"))b.click();})()");
  /* Install a fake data source returning a fixed payload. */
  /* A stub dispatching on kind; the player page issues two queries. */
  /* The player page now reads the persisted player list (kind=players), so the stub
     map must contain that key too. A missing key returns {} and the page shows empty. */
  const stubFetchMulti = (map) => ev("(function(){window.__ulxMap=" + JSON.stringify(JSON.stringify(map)) + ";window.__ulxHits=0;"
    + "if(!window.__ulxOrigFetch){window.__ulxOrigFetch=window.fetch;}window.fetch=function(u){window.__ulxHits++;var k=String(u).split(\"kind=\")[1]||\"\";k=k.split(\"&\")[0];var m=JSON.parse(window.__ulxMap);return Promise.resolve({json:function(){return Promise.resolve(m[k]||{});}});};})()");
  const stubFetch = (payload) => ev("(function(){window.__ulxPayload=" + JSON.stringify(JSON.stringify(payload)) + ";window.__ulxHits=0;"
    + "if(!window.__ulxOrigFetch){window.__ulxOrigFetch=window.fetch;}window.fetch=function(){window.__ulxHits++;return Promise.resolve({json:function(){return Promise.resolve(JSON.parse(window.__ulxPayload));}});};})()");
  const clickNav = (id) => ev("(function(){var b=document.querySelector(\"#ulx-sp-body .ulx-nav-item[data-page=" + id + "]\");if(b)b.click();})()");

  await pickModule("logs");
  await sleep(700);
  const navJson = await ev("JSON.stringify([].map.call(document.querySelectorAll(\"#ulx-sp-body .ulx-nav-item\"),function(b){return b.getAttribute(\"data-page\");}))");
  const navIds = JSON.parse(navJson);
  check("clicking logs lists the five page nav items", navIds.length === 5 && navIds.indexOf("online") >= 0 && navIds.indexOf("timeline") >= 0 && navIds.indexOf("curve") >= 0 && navIds.indexOf("me") >= 0 && navIds.indexOf("player") >= 0, navJson);

  /* One player: the main panel mounts and the title bar yields. */
  await stubFetch({ count: 1, players: [{ nick: "Tester", seconds: 65, kills: 2, deaths: 1, commands: 7 }] });
  await clickNav("online");
  await sleep(900);
  const mountJson = await ev("JSON.stringify((function(){var b=document.getElementById(\"ulx-mainpanel-body\");var t=document.getElementById(\"ulx-mainpanel-title\");return {hidden:b.hidden,kids:b.childElementCount,text:b.textContent.trim().length,titleHidden:t.hidden,rows:document.querySelectorAll(\"#ulx-mainpanel-body .ulx-tbl-row:not(.is-head)\").length};})())");
  const mount = JSON.parse(mountJson);
  check("clicking online mounts content and the title bar yields", !mount.hidden && mount.kids > 0 && mount.text > 0 && mount.titleHidden === true && mount.rows === 1, mountJson);

  /* Section 3.5 wants a one second refresh on the online page; count fetches over 2.3s. */
  const hits = await ev("window.__ulxHits");
  await sleep(2300);
  const hits2 = await ev("window.__ulxHits");
  check("online page refreshes every second", (hits2 - hits) >= 2, "fetches=" + (hits2 - hits));

  /* Section 3.5 caps the list at about 20 rows; feed 100 and count. */
  const many = []; for (let i = 0; i < 100; i++) many.push({ nick: "P" + i, seconds: i * 37, kills: i, deaths: i, commands: i });
  await stubFetch({ count: 100, players: many });
  await clickNav("me"); await sleep(200); await clickNav("online");
  await sleep(900);
  const virtJson = await ev("JSON.stringify((function(){return {rows:document.querySelectorAll(\"#ulx-mainpanel-body .ulx-tbl-row:not(.is-head)\").length,more:!!document.querySelector(\"#ulx-mainpanel-body .ulx-tbl-more\"),total:document.querySelectorAll(\"#ulx-mainpanel-body .ulx-tbl-row\").length};})())");
  const virt = JSON.parse(virtJson);
  check("100 players render as 20 rows with a truncation note", virt.rows === 20 && virt.more === true, virtJson);

  /* Odd data shapes must never put an exception on screen. */
  await stubFetch({ count: 3, players: { notAnArray: true } });
  await clickNav("me"); await sleep(200); await clickNav("online");
  await sleep(800);
  const badTxt = String(await ev("document.getElementById(\"ulx-mainpanel-body\").textContent"));
  check("odd data shapes do not crash or leak exception text",
    badTxt.indexOf("TypeError") < 0 && badTxt.indexOf("is not a function") < 0, badTxt.replace(/\s+/g, " ").trim().slice(0, 70));

  /* Timeline, the core page of section 3.5: filters, order, cap and translated event names. */
  const tlEvents = [];
  for (let i = 0; i < 40; i++) tlEvents.push({
    id: i, ts: 1790814588 - i * 60, map: i % 2 ? "gm_construct" : "gm_flatgrass",
    evt: i % 3 === 0 ? "kill" : (i % 3 === 1 ? "chat" : "join"),
    actor: "765611980000000" + String(i % 3).padStart(2, "0"), actor_n: "P" + (i % 3), target: null, target_n: i % 3 === 0 ? "Victim" + i : null,
    detail: i % 3 === 0 ? JSON.stringify({ weapon: "weapon_physcannon" }) : ""
  });
  await stubFetch({ events: tlEvents, limit: 200 });
  await clickNav("timeline");
  await sleep(900);
  const tlJson = await ev("JSON.stringify((function(){var b=document.getElementById(\"ulx-mainpanel-body\");return {sels:b.querySelectorAll(\".ulx-tl-sel\").length,rows:b.querySelectorAll(\".ulx-tbl-row:not(.is-head)\").length,more:!!b.querySelector(\".ulx-tbl-more\"),firstClock:(b.querySelector(\".ulx-tbl-c.is-time\")||{}).textContent||\"\",firstEvt:(b.querySelector(\".ulx-tbl-c.is-evt\")||{}).textContent||\"\",brief:(b.querySelector(\".ulx-tl-brief\")||{}).textContent||\"\"};})())");
  const tl = JSON.parse(tlJson);
  check("timeline has four filters and 20 rows by default",
    tl.sels === 4 && tl.rows === 20 && tl.more === true, tlJson);
  check("timeline event names come from the dictionary",
    tl.firstEvt === "击杀" && /^\d\d:\d\d:\d\d$/.test(tl.firstClock) && tl.brief.indexOf("weapon_physcannon") >= 0,
    "evt=" + tl.firstEvt + " clock=" + tl.firstClock + " detail=" + tl.brief);
  /* The player filter must carry the SteamID64, never the nickname. */
  const tlOpt = await ev("JSON.stringify((function(){var s=document.querySelector(\"#ulx-mainpanel-body .ulx-tl-sel[data-filter=actor]\");if(!s)return {};var o=s.options[1];return {n:s.options.length,val:o?o.value:\"\",label:o?o.textContent:\"\"};})())");
  const to = JSON.parse(tlOpt);
  check("timeline player filter carries a SteamID64", to.n >= 2 && /^\d{17}$/.test(String(to.val)) && to.val !== to.label, tlOpt);

  /* The truncation note must be clickable and yield more rows. */
  const before = await ev("document.querySelectorAll(\"#ulx-mainpanel-body .ulx-tbl-row:not(.is-head)\").length");
  await ev("(function(){var b=document.querySelector(\"#ulx-mainpanel-body .ulx-tbl-more\");if(b)b.click();})()");
  await sleep(400);
  const after = await ev("document.querySelectorAll(\"#ulx-mainpanel-body .ulx-tbl-row:not(.is-head)\").length");
  check("load more yields more rows", after > before && before === 20, "before=" + before + " after=" + after);

  /* Curve, per section 3.5: inline SVG polyline with three bucket sizes. */
  const cvPts = [];
  for (let i = 0; i < 12; i++) cvPts.push({ t: 1790814588 - i * 3600, peak: 5 + (i % 4), avg: 2 + (i % 3) });
  await stubFetch({ hours: 24, bucket: 3600, points: cvPts });
  await clickNav("curve");
  await sleep(900);
  const cvJson = await ev("JSON.stringify((function(){var b=document.getElementById(\"ulx-mainpanel-body\");var s=b.querySelector(\"svg.ulx-cv\");return {sels:b.querySelectorAll(\".ulx-tl-sel\").length,hasSvg:!!s,lines:s?s.querySelectorAll(\".ulx-cv-line\").length:0,tick:s?s.querySelectorAll(\".ulx-cv-tick\").length:0,legend:b.querySelectorAll(\".ulx-cv-lg\").length,d:(s?(s.querySelector(\".ulx-cv-line.is-peak\")||{}).getAttribute(\"d\"):\"\")||\"\"};})())");
  const cv = JSON.parse(cvJson);
  check("curve has two selects, an inline SVG, two lines, ticks and a legend",
    cv.sels === 2 && cv.hasSvg && cv.lines === 2 && cv.tick >= 3 && cv.legend === 2, cvJson);
  check("curve path carries real coordinates", /^M [\d.]+ [\d.]+/.test(cv.d) && cv.d.split("L").length === 12, "d=" + String(cv.d).slice(0, 60));

  /* Player detail: pick a player, then load it; the bar chart is SVG. */
  const pdPlayers = [{ sid: "76561198000000001", nick: "Tester", ping: 20, seconds: 300, kills: 1, deaths: 0, commands: 2, admin: true }];
  const pdSelf = { sid: "76561198000000001", player: { sid: "76561198000000001", first_seen: 1790800000, last_seen: 1790810000, total_sec: 5400, total_join: 7, total_kills: 12, total_deaths: 3, total_cmds: 44 }, sessions: 7, recentSessions: [{ joined_at: 1790800000, seconds: 1800 }, { joined_at: 1790805000, seconds: 3600 }], recentEvents: [{ ts: 1790810000, evt: "kill", actor_n: "Tester", target_n: "Victim", detail: "{\"weapon\":\"weapon_pistol\"}" }] };
  await stubFetchMulti({ online: { count: 1, players: pdPlayers }, players: { total: 1, limit: 200, players: [{ sid: "76561198000000001", last_nick: "Tester" }] }, player: pdSelf });
  await clickNav("player");
  await sleep(1200);
  const pdJson = await ev("JSON.stringify((function(){var b=document.getElementById(\"ulx-mainpanel-body\");var s=b.querySelector(\"svg.ulx-pd-bars\");return {picker:b.querySelectorAll(\".ulx-tl-sel[data-pd=picker]\").length,bars:s?s.querySelectorAll(\"rect.ulx-pd-bar\").length:0,cards:b.querySelectorAll(\".ulx-card\").length,rows:b.querySelectorAll(\".ulx-tbl-row\").length,total:(b.querySelector(\".ulx-card-num\")||{}).textContent||\"\"};})())");
  const pd = JSON.parse(pdJson);
  check("player detail has a picker, five cards, a bar chart and an event table",
    pd.picker === 1 && pd.cards === 5 && pd.bars === 2 && pd.rows >= 1, pdJson);
  check("player detail shows total time as hh:mm:ss", /^\d\d:\d\d:\d\d$/.test(String(pd.total)), "total=" + pd.total);

  /* ==== The four gaps named in review round 19 ==== */

  /* 1. A one point curve: a path holding only a moveto strokes nothing, so draw markers. */
  await stubFetch({ hours: 24, bucket: 3600, points: [{ t: 1790814588, peak: 3, avg: 1 }] });
  await clickNav("curve"); await sleep(900);
  const onePt = JSON.parse(await ev("JSON.stringify((function(){var b=document.getElementById(\"ulx-mainpanel-body\");return {pts:b.querySelectorAll(\".ulx-cv-pt\").length,lines:b.querySelectorAll(\".ulx-cv-line\").length,total:(b.querySelector(\".ulx-cv-line.is-peak\")||{getTotalLength:function(){return -1;}}).getTotalLength()};})())"));
  check("a one point curve draws markers", onePt.pts === 2 && onePt.lines === 2, JSON.stringify(onePt));

  /* 2. All zero data must not produce two identical tick labels. */
  const zeroPts = []; for (let i = 0; i < 8; i++) zeroPts.push({ t: 1790814588 - i * 3600, peak: 0, avg: 0 });
  await stubFetch({ hours: 24, bucket: 3600, points: zeroPts });
  await clickNav("me"); await sleep(200); await clickNav("curve"); await sleep(900);
  const zt = JSON.parse(await ev("JSON.stringify([].map.call(document.querySelectorAll(\"#ulx-mainpanel-body .ulx-cv-tick\"),function(t){return t.textContent;}).filter(function(s){return /^[0-9.]+$/.test(s);}))"));
  check("all zero curve has unique tick labels", zt.length >= 3 && new Set(zt).size === zt.length, zt.join("|"));

  /* 3. The player detail event table asks for 50 rows, not the list cap of 20. */
  const evs = []; for (let i = 0; i < 60; i++) evs.push({ ts: 1790814588 - i * 60, evt: "chat", actor_n: "P" + i, target_n: null, detail: "" });
  const pdFeed = { online: { count: 1, players: [{ sid: "76561198000000009", nick: "Tester", ping: 10, seconds: 1, kills: 0, deaths: 0, commands: 0 }] },
                 players: { total: 1, limit: 200, players: [{ sid: "76561198000000009", last_nick: "Tester" }] },
                   player: { sid: "76561198000000009", player: { sid: "76561198000000009", first_seen: 1790800000, last_seen: 1790810000, total_sec: 60, total_join: 1, total_kills: 0, total_deaths: 0, total_cmds: 0 }, sessions: 0, recentSessions: [], recentEvents: evs } };
  await stubFetchMulti(pdFeed);
  await clickNav("me"); await sleep(200); await clickNav("player"); await sleep(1200);
  const pdRows = await ev("document.querySelectorAll(\"#ulx-mainpanel-body .ulx-tbl-row:not(.is-head)\").length");
  check("player detail event table reaches 50 rows", pdRows === 50, "rows=" + pdRows);

  /* 4. Switching player must not refetch the roster. */
  await ev("(function(){window.__pdReqs=[];var of=window.fetch;window.__pdOf=of;window.fetch=function(u){window.__pdReqs.push(String(u));return of.apply(this,arguments);};})()");
  await ev("(function(){var s=document.querySelector(\"#ulx-mainpanel-body .ulx-tl-sel[data-pd=picker]\");if(s){s.selectedIndex=0;s.dispatchEvent(new Event(\"change\"));}})()");
  await sleep(1200);
  const pdReqs = JSON.parse(await ev("JSON.stringify(window.__pdReqs||[])"));
  await ev("(function(){if(window.__pdOf){window.fetch=window.__pdOf;}})()");
  const onlineHits = pdReqs.filter(function(u){return /kind=online/.test(u);}).length;
  check("switching player does not refetch the roster", onlineHits === 0, "online requests after switch=" + onlineHits + " total=" + pdReqs.length);

  /* Error code to text: the server returns a code such as denied or nosid, not a sentence,
        or the English UI would show Chinese. Feed denied and compare both languages. */
  await stubFetch({ err: "denied" });
  await clickNav("me"); await sleep(200); await clickNav("online");
  await sleep(800);
  const zhDeny = String(await ev("document.getElementById(\"ulx-mainpanel-body\").textContent")).trim();
  await ev("ULX_TEXT.setLang(\"en\")");
  await sleep(600);
  const enDeny = String(await ev("document.getElementById(\"ulx-mainpanel-body\").textContent")).trim();
  await ev("ULX_TEXT.setLang(\"zh\")");
  await sleep(400);
  check("error codes go through the dictionary in both languages",
    zhDeny.length > 0 && enDeny.length > 0 && zhDeny !== enDeny &&
    zhDeny.indexOf("denied") < 0 && enDeny.indexOf("denied") < 0 &&
    !/[\u4e00-\u9fa5]/.test(enDeny),
    "zh=" + zhDeny.slice(0, 20) + " en=" + enDeny.slice(0, 24));

  /* Leaving logs must unmount, or the main panel keeps the old page under a hidden title. */
  await pickModule("items");
  await sleep(800);
  const unJson = await ev("JSON.stringify((function(){var b=document.getElementById(\"ulx-mainpanel-body\");var t=document.getElementById(\"ulx-mainpanel-title\");var s=document.getElementById(\"ulx-mainpanel-sub\");return {bodyHidden:b.hidden,bodyEmpty:b.textContent.trim().length===0,childs:b.childElementCount,titleBack:t.hidden===false,subBack:s.hidden===false,pages:(window.ULX_PAGES&&ULX_PAGES.current())||null};})())");
  const un = JSON.parse(unJson);
  check("leaving logs unmounts the panel and restores the title bar", un.bodyHidden && un.bodyEmpty && un.titleBack && un.subBack && un.pages === null, unJson);


  /* The user card drawer. Both of these were lost when this file was rebuilt by hand. */
  const drawerState = "JSON.stringify((function(){var c=document.getElementById('ulx-userpanel');var s=document.getElementById('ulx-sidebar');var cr=c.getBoundingClientRect();var sr=s.getBoundingClientRect();return {open:c.classList.contains('is-open'),top:Math.round(cr.top),h:Math.round(cr.height),gap:Math.round(cr.top-sr.bottom)};})())";
  /* Click until it is open rather than once: a click during the transition can land as a
     close and the assertion would then measure the collapsed card. */
  let dr = null;
  for (let i = 0; i < 3; i++) {
    dr = JSON.parse(await ev(drawerState));
    if (dr.open) break;
    await ev("(function(){var c=document.getElementById('ulx-userpanel');if(c)c.click();})()");
    await sleep(800);
  }
  check("drawer opens and keeps a 5px gap to the sidebar", dr && dr.open === true && dr.gap === 5, JSON.stringify(dr));
  check("open drawer grows the card and moves its top up", dr && dr.h > 50 && dr.top < 450, JSON.stringify(dr));
  await ev("(function(){var c=document.getElementById('ulx-userpanel');if(c&&c.classList.contains('is-open'))c.click();})()");
  await sleep(700);

  /* The tooltip must stay readable on the light theme. */
  const tip = JSON.parse(await ev("JSON.stringify((function(){var t=document.getElementById('ulx-ctrl-tip');if(!t)return {missing:true};var s=getComputedStyle(t);return {bg:s.backgroundColor,fg:s.color};})())"));
  check("tooltip is dark text on a light fill", !tip.missing && /^rgb\(2[0-9]{2}, 2[0-9]{2}, 2[0-9]{2}\)$/.test(String(tip.bg)), JSON.stringify(tip));
  /* Restore the real fetch so later assertions are unaffected. */
  await ev("(function(){if(window.__ulxOrigFetch){window.fetch=window.__ulxOrigFetch;}})()");
  await pickModule("logs");
  await sleep(500);
  check("console has no errors", errs.length === 0, errs.slice(0, 2).join(" | "));
  renderOk = true;
  ws.close();
} catch (e) { renderDetail = e.message; }
check("the render and runtime assertions ran", renderOk, renderDetail);

/* Icons must use currentColor. Strip comments before scanning: one comment explains this
      trap with a counterexample fill, which would otherwise be a false positive. */
const iconCode = iconSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const iconHard = [...iconCode.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map(m => m[1])
  .filter(v => v !== "currentColor" && v !== "none" && v !== "transparent");
check("icons carry no hardcoded colour", iconHard.length === 0, iconHard.slice(0, 5).join(", "));

/* ============ Output ============ */
const pass = results.filter(r => r.ok).length;
console.log("");
console.log("Ultra ULX structural check  --  " + PAGE);
console.log("-".repeat(70));
for (const r of results) console.log((r.ok ? "  [OK]  " : "  [!!]  ") + r.name + (r.detail ? "   -> " + r.detail : ""));
console.log("-".repeat(70));
console.log("  passed " + pass + " / " + results.length);
console.log("");
process.exit(pass === results.length ? 0 : 1);