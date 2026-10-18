/**
 * audit-all.mjs -- every mechanical invariant of the addon in one run.
 *
 * Written after three failures in a row: a missing include entry that broke the item panel,
 * two modules that no load list named, and a language registry that lost its own keys. Each was
 * found by hand, one at a time, and each report said "fixed" while the next one was still there.
 * This checks them all at once so the answer is a list, not a hope.
 *
 *   node audit-all.mjs <addon lua dir>
 *   exit 0 all pass, 1 something failed
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
if (!ROOT) { console.error("usage: node audit-all.mjs <lua dir>"); process.exit(2); }

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail || "" });

/* Read every lua file once. */
const FILES = new Map();
const walk = (d, pre = "") => {
  for (const e of fs.readdirSync(d)) {
    const q = path.join(d, e);
    if (fs.statSync(q).isDirectory()) walk(q, pre + e + "/");
    else if (e.endsWith(".lua")) FILES.set(pre + e, fs.readFileSync(q, "utf8"));
  }
};
walk(ROOT);

const strip = (s) => s.replace(/--\[\[[\s\S]*?\]\]/g, "").split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
const code = new Map([...FILES].map(([k, v]) => [k, strip(v)]));
const has = (f) => FILES.has(f);

/* 1. Every include target exists. */
{
  const bad = [];
  for (const [f, s] of code) {
    for (const m of s.matchAll(/(?:include|AddCSLuaFile)\(\s*"([^"]+\.lua)"/g)) {
      if (!has(m[1])) bad.push(f + " -> " + m[1]);
    }
  }
  check("every literal include resolves", bad.length === 0, bad.slice(0, 8).join("; "));
}

/* 2. Every file that registers something is named by a load list. */
{
  const REG = /xgui\.addModule\(|xgui\.addSVModule\(|xgui\.addSettingModule\(|xgui\.addSubModule\(|xgui\.addCmd\(|xgui\.addDataType\(|xgui\.hookEvent\(|ulx\.registerItems\(/;
  /* The lists, read from the files that own them. */
  const named = new Set();
  const collect = (f) => {
    const s = code.get(f) || "";
    /* Entry form only: a path inside a comment is not a load path. */
    for (const m of s.matchAll(/\{\s*"([^"]+\.lua)"\s*,\s*"[a-z]+"\s*\}/g)) named.add(m[1]);
    for (const m of s.matchAll(/"([A-Za-z_0-9]+\.lua)"/g)) named.add(m[1]);
  };
  collect("ulx/shared/manifest.lua");
  collect("ulx/modules/sv/xgui_server.lua");
  collect("ulx/items/init.lua");
  collect("ulx/xgui/framework/init.lua");
  const bad = [];
  for (const [f, s] of code) {
    if (f.startsWith("ulx/modules/")) continue;               /* directory scan */
    if (f.startsWith("ulx/items/") && f !== "ulx/items/init.lua") continue;
    if (f.startsWith("ulx/language/")) continue;
    if (f.startsWith("ulib/") || f.startsWith("autorun/")) continue;
    if (f === "ulx/init.lua" || f === "ulx/cl_init.lua") continue;
    if (!REG.test(s)) continue;
    const base = f.split("/").pop();
    if (!named.has(base) && !named.has(f)) bad.push(f);
  }
  check("every registering file is in a load list", bad.length === 0, bad.join(", "));
}


/* 4. Every xgui module name is unique. */
{
  const seen = new Map();
  const dupes = [];
  for (const [f, s] of code) {
    /* The registration call decides the realm: addModule is a tab, addSVModule is a server
       module. A client file and its server half legitimately share the name. */
    for (const m of s.matchAll(/xgui\.add(Module|SVModule|SettingModule|SubModule)\(\s*"([^"]+)"/g)) {
      const k = m[1] + "|" + m[2];
      if (seen.has(k) && seen.get(k) !== f) dupes.push(m[2] + " (" + m[1] + ")  " + seen.get(k) + " and " + f);
      else seen.set(k, f);
    }
  }
  check("no duplicate xgui module names", dupes.length === 0, dupes.join("; "));
}

/* 5. Every _xgui command called has a handler. */
{
  const registered = new Set();
  const called = new Map();
  for (const [f, s] of code) {
    for (const m of s.matchAll(/xgui\.addCmd\(\s*"([^"]+)"/g)) registered.add(m[1]);
    for (const m of s.matchAll(/RunConsoleCommand\(\s*"_xgui"\s*,\s*"([^"]+)"/g)) {
      if (!called.has(m[1])) called.set(m[1], f);
    }
  }
  const bad = [...called].filter(([k]) => !registered.has(k));
  check("every _xgui call has a handler", bad.length === 0, bad.map(([k, f]) => k + " from " + f).join("; "));
}

/* 6. Every prepareDataType has a matching addDataType. */
{
  const providers = new Set();
  const consumers = new Map();
  for (const [f, s] of code) {
    for (const m of s.matchAll(/addDataType\(\s*"([^"]+)"/g)) providers.add(m[1]);
    for (const m of s.matchAll(/prepareDataType\(\s*"([^"]+)"/g)) {
      if (!consumers.has(m[1])) consumers.set(m[1], f);
    }
  }
  const bad = [...consumers].filter(([k]) => !providers.has(k));
  check("every prepareDataType has a provider", bad.length === 0, bad.map(([k, f]) => k + " needed by " + f).join("; "));
}

/* 7. Every net channel has a receiver and a sender. */
{
  const sends = new Set(), recvs = new Set(), names = new Set();
  for (const [, s] of code) {
    for (const m of s.matchAll(/net\.Start\(\s*"([^"]+)"/g)) sends.add(m[1]);
    for (const m of s.matchAll(/net\.Receive\(\s*"([^"]+)"/g)) recvs.add(m[1]);
    for (const m of s.matchAll(/util\.AddNetworkString\(\s*"([^"]+)"/g)) names.add(m[1]);
  }
  const noRecv = [...sends].filter((k) => !recvs.has(k));
  const noSend = [...recvs].filter((k) => !sends.has(k));
  check("every net channel has a receiver", noRecv.length === 0, noRecv.join(", "));
  check("every net channel has a sender", noSend.length === 0, noSend.join(", "));
}

/* 8. The dictionaries agree, and every key they define is reachable.
      Two traps here. The earlier version read only string values, so admin_warn_lv, which is a
      table of four labels, looked missing from all four languages when in fact all four define
      it. A dictionary entry may be a table. And the set comparison has to be on assignments,
      not on parsed values, or that key disappears from the count as well. */
{
  const readKeys = (f) => {
    const s = FILES.get(f) || "";
    return new Set([...s.matchAll(/T\["([^"]+)"\]\s*=/g)].map((m) => m[1]));
  };
  const names = ["zh-cn", "en", "ru", "lzh"];
  const sets = names.map((n) => readKeys("ulx/language/" + n + ".lua"));
  const first = sets[0];
  const differing = [];
  names.forEach((n, k) => {
    const only = [...first].filter((x) => !sets[k].has(x));
    const extra = [...sets[k]].filter((x) => !first.has(x));
    if (only.length || extra.length) differing.push(n + " missing " + only.length + " extra " + extra.length);
  });
  check("all dictionaries define the same keys", differing.length === 0,
    differing.join("; ") + "   sizes " + sets.map((s, k) => names[k] + "=" + s.size).join(" "));

  /* Every key the code asks for must exist in every dictionary, not just the fallback. */
  const used = new Set();
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    for (const m of s.matchAll(/(?:xgui\.T|ULib\.ulx_lang\.T|L\.T|Tsv|Tu|TL)\(\s*"([^"]+)"/g)) {
      if (!m[1].endsWith("_")) used.add(m[1]);
    }
  }
  const absent = [];
  for (const k of used) {
    const gone = names.filter((n, idx) => !sets[idx].has(k));
    if (gone.length) absent.push(k + " absent from " + gone.join(","));
  }
  check("every translation key used exists in all four", absent.length === 0, absent.slice(0, 8).join("; "));
}

/* 9. No two keys render the same string in one language but differ in another. */
{
  const read = (f) => {
    const m = new Map();
    for (const x of (FILES.get(f) || "").matchAll(/T\["([^"]+)"\]\s*=\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
    return m;
  };
  const langs = ["ulx/language/zh-cn.lua", "ulx/language/en.lua", "ulx/language/ru.lua", "ulx/language/lzh.lua"].filter(has);
  const zh = read(langs[0]);
  const byText = new Map();
  for (const [k, v] of zh) { if (!byText.has(v)) byText.set(v, []); byText.get(v).push(k); }
  const conflicts = [];
  for (const [text, keys] of byText) {
    if (keys.length < 2) continue;
    for (const lf of langs.slice(1)) {
      const d = read(lf);
      const vals = new Set(keys.map((k) => d.get(k)));
      if (vals.size > 1) { conflicts.push(text + " in " + lf.split("/").pop()); break; }
    }
  }
  /* Not fatal on its own: xgui.T resolves a label back to its key by the rendered string, so a
     collision can re-render a label with the wrong key. The registry now marks a colliding
     string and leaves the panel alone, which keeps the wording rather than showing a wrong
     translation. Counted here so the number is visible when the dictionaries are edited. */
  check("no key pair renders the same but differs elsewhere", conflicts.length === 0,
    conflicts.length + " collision groups. The dangerous ones ship as" +
    " ulx/language/collisions.lua and stay ambiguous; the rest translate.");
}

/* 11. Every access string required is declared, either by registerAccess or by a ULX command. */
{
  const declared = new Set(["ULib.ACCESS_ALL", "ULib.ACCESS_OPERATOR", "ULib.ACCESS_ADMIN", "ULib.ACCESS_SUPERADMIN"]);
  const cmdAccess = new Set();
  const used = new Map();
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    s.split("\n").forEach((l, i) => {
      let m;
      if ((m = l.match(/\bregisterAccess\(\s*"([^"]+)"/))) declared.add(m[1]);
      if ((m = l.match(/ulx\.command\(\s*[^,]+,\s*"([^"]+)"/))) cmdAccess.add(m[1]);
      if ((m = l.match(/\bdefaultAccess\(\s*"([^"]+)"/))) used.set(m[1], f + ":" + (i + 1));
      /* Only these two are permission checks. db:query is a database handle and sql.Query is the SQL library. */
      if ((m = l.match(/ULib\.ucl\.query\(\s*(?:[\w.:]+\s*,\s*)?"([^"]+)"/))) used.set(m[1], f + ":" + (i + 1));
      if ((m = l.match(/\bply\s*:\s*query\(\s*"([^"]+)"/))) used.set(m[1], f + ":" + (i + 1));
      if ((m = l.match(/ULib\.ucl\.query\(\s*[^,]+,\s*"([^"]+)"/))) used.set(m[1], f + ":" + (i + 1));
      if ((m = l.match(/addDataType\([^,]+,[^,]+,\s*"([^"]+)"/))) used.set(m[1], f + ":" + (i + 1));
    });
  }
  const bad = [...used].filter(([k]) => !declared.has(k) && !cmdAccess.has(k) && !k.startsWith("ULib."));
  check("every access string required is declared", bad.length === 0, bad.map(([k, w]) => k + " at " + w).join("; "));
}

/* 10. Every file is on a load path, judged by the loaders that exist. */
{
  const named = new Set();
  for (const f of ["ulx/init.lua", "ulx/cl_init.lua", "ulx/shared/manifest.lua", "ulx/modules/sv/xgui_server.lua", "ulx/xgui/framework/init.lua", "ulx/items/init.lua"]) {
    const s = code.get(f) || "";
    for (const m of s.matchAll(/"([^"]+\.lua)"/g)) named.add(m[1]);
    for (const m of s.matchAll(/"([a-z_0-9]+\.lua)"/g)) named.add(m[1]);
    for (const m of s.matchAll(/file\.Find\(\s*"([^"]+)\//g)) named.add("@scan:" + m[1]);
    for (const m of s.matchAll(/MODULE_DIRS\s*=\s*\{([\s\S]{0,300}?)\n\}/g)) {
      for (const x of m[1].matchAll(/\{\s*"(\w+)"/g)) named.add("@scan:ulx/modules/" + x[1]);
    }
    /* The xgui folder is loaded by name list, which the collect step above already read. */
  }
  const bad = [];
  for (const f of FILES.keys()) {
    if (f.startsWith("ulib/") || f.startsWith("autorun/") || f.startsWith("entities/")) continue;
    if (f.startsWith("ulx/language/")) continue;
    if (f === "ulx/init.lua" || f === "ulx/cl_init.lua") continue;
    const base = f.split("/").pop();
    if (named.has(f) || named.has(base)) continue;
    const dir = f.split("/").slice(0, -1).join("/");
    if (named.has("@scan:" + dir)) continue;
    if (dir.startsWith("ulx/items")) continue;
    bad.push(f);
  }
  check("every file is reachable from a loader", bad.length === 0, bad.join(", "));
}

/* 14. Every event a panel listens for is reachable from the server.

       The server never names an event. It writes a flag, and the client turns the flag into an
       event name: flag 1 becomes clear, process and done; 2 and 3 become add and update; 4
       remove; 5 clear; 6 done; 7 data. So the check has to read the server in the server own
       vocabulary, which is addData, updateData, removeData, sendDataEvent and sendDataTable.

       add, update, remove and data need an explicit call that names the datatype. clear,
       process and done are also reachable through the dynamic path: sendDataTable iterates
       every registered datatype when it is given an empty list or a variable, and a client
       refresh asks for exactly that. So those three are reachable for any datatype that
       addDataType registered. */
{
  const FLAG_EVENTS = {
    "1": ["clear", "process", "done"], "2": ["add"], "3": ["update"],
    "4": ["remove"], "5": ["clear"], "6": ["done"], "7": ["data"],
  };
  const registered = new Set();
  const explicit = new Map();          /* dtype -> Set of events, from a call that names it */
  const listens = [];
  for (const [f, s] of code) {
    for (const m of s.matchAll(/addDataType\(\s*"([^"]+)"/g)) registered.add(m[1]);
    for (const m of s.matchAll(/prepareDataType\(\s*"([^"]+)"/g)) registered.add(m[1]);
    const add = (dtype, ev) => {
      if (!explicit.has(dtype)) explicit.set(dtype, new Set());
      explicit.get(dtype).add(ev);
    };
    for (const m of s.matchAll(/xgui\.addData\(\s*[^,]+,\s*"([^"]+)"/g)) add(m[1], "add");
    for (const m of s.matchAll(/xgui\.updateData\(\s*[^,]+,\s*"([^"]+)"/g)) add(m[1], "update");
    for (const m of s.matchAll(/xgui\.removeData\(\s*[^,]+,\s*"([^"]+)"/g)) add(m[1], "remove");
    for (const m of s.matchAll(/xgui\.sendDataEvent\(\s*[^,]+,\s*(\d+)\s*,\s*"([^"]+)"/g)) {
      for (const ev of FLAG_EVENTS[m[1]] || []) add(m[2], ev);
    }
    for (const m of s.matchAll(/xgui\.sendDataTable\(\s*[^,]+,\s*\{([^}]*)\}/g)) {
      for (const x of m[1].matchAll(/"([^"]+)"/g)) for (const ev of FLAG_EVENTS["1"]) add(x[1], ev);
    }
    for (const m of s.matchAll(/xgui\.sendDataTable\(\s*[^,]+,\s*"([^"]+)"/g)) {
      for (const ev of FLAG_EVENTS["1"]) add(m[1], ev);
    }
    for (const m of s.matchAll(/hookEvent\(\s*"([^"]+)"\s*,\s*"([^"]+)"/g)) {
      listens.push({ dtype: m[1], ev: m[2], file: f });
    }
  }
  const DYNAMIC = new Set(["clear", "process", "done"]);
  const dead = [];
  for (const l of listens) {
    if ((explicit.get(l.dtype) || new Set()).has(l.ev)) continue;
    if (DYNAMIC.has(l.ev) && registered.has(l.dtype)) continue;
    dead.push(l.dtype + "." + l.ev + " at " + l.file);
  }
  check("every listened event is reachable from the server", dead.length === 0, dead.join("; "));
}

/* 15. Every event the server can emit has somebody listening, counted per event not per datatype.
       An emitter with no listener is silent work: the server builds and ships a payload that no
       panel reads. This is the check that found users.update, users.remove, accesses.process,
       bans.data, bans.process and playermodels.process all firing into nothing. */
{
  const FLAG_EVENTS = {
    "1": ["clear", "process", "done"], "2": ["add"], "3": ["update"],
    "4": ["remove"], "5": ["clear"], "6": ["done"], "7": ["data"],
  };
  const listened = new Set();
  const emitted = new Map();
  for (const [f, s] of code) {
    const emit = (dtype, ev) => {
      if (!emitted.has(dtype + "." + ev)) emitted.set(dtype + "." + ev, f);
    };
    for (const m of s.matchAll(/xgui\.addData\(\s*[^,]+,\s*"([^"]+)"/g)) emit(m[1], "add");
    for (const m of s.matchAll(/xgui\.updateData\(\s*[^,]+,\s*"([^"]+)"/g)) emit(m[1], "update");
    for (const m of s.matchAll(/xgui\.removeData\(\s*[^,]+,\s*"([^"]+)"/g)) emit(m[1], "remove");
    for (const m of s.matchAll(/xgui\.sendDataEvent\(\s*[^,]+,\s*(\d+)\s*,\s*"([^"]+)"/g)) {
      for (const ev of FLAG_EVENTS[m[1]] || []) emit(m[2], ev);
    }
    for (const m of s.matchAll(/hookEvent\(\s*"([^"]+)"\s*,\s*"([^"]+)"/g)) listened.add(m[1] + "." + m[2]);
  }
  /* clear and done are optional: a panel that rebuilds in process does not need them. */
  const OPTIONAL = new Set(["clear", "done"]);
  const unread = [...emitted].filter(([k]) => {
    const ev = k.split(".").pop();
    return !listened.has(k) && !OPTIONAL.has(ev);
  });
  check("every event the server emits is read by a panel", unread.length === 0,
    unread.map(([k, f]) => k + " emitted at " + f).join("; "));
}

/* 16. The precomputed collision list matches the dictionaries.

       xgui.T cannot tell a dangerous collision from a harmless one at runtime, because only the
       current dictionary is loaded. The split is computed from all four and shipped as
       ulx/language/collisions.lua. Editing a dictionary without regenerating it would leave the
       list stale, which is exactly the kind of silent drift this gate exists to catch. */
{
  const read = (f) => {
    const m = new Map();
    for (const x of (FILES.get(f) || "").matchAll(/T\["([^"]+)"\]\s*=\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
    return m;
  };
  const names = ["zh-cn", "en", "ru", "lzh"];
  const dicts = names.map((n) => read("ulx/language/" + n + ".lua"));
  const byText = new Map();
  for (const [k, v] of dicts[0]) { if (!byText.has(v)) byText.set(v, []); byText.get(v).push(k); }
  const expected = new Set();
  for (const [text, keys] of byText) {
    if (keys.length < 2) continue;
    if (dicts.slice(1).some((d) => new Set(keys.map((k) => d.get(k) ?? "?")).size > 1)) expected.add(text);
  }
  const shipped = new Set();
  const src = FILES.get("ulx/language/collisions.lua") || "";
  for (const m of src.matchAll(/\["((?:[^"\\]|\\.)*)"\]\s*=\s*true/g)) shipped.add(m[1].replace(/\\(.)/g, "$1"));
  const missing = [...expected].filter((t) => !shipped.has(t));
  const extra = [...shipped].filter((t) => !expected.has(t));
  check("the collision list matches the dictionaries", missing.length === 0 && extra.length === 0,
    "stale: " + missing.length + " missing, " + extra.length + " no longer colliding. Run tools/gen-collisions.mjs");
}


/* 17. Every registered panel has a label for its tab.

       buildTabs asks for tab_<module name>, and a key that does not exist renders as the key
       itself, so the sidebar would show tab_ai_bot instead of a name. That is exactly how this
       check found ai_bot registered as a module with no tab_ai_bot in any dictionary. */
{
  const keys = new Set();
  for (const m of (FILES.get("ulx/language/zh-cn.lua") || "").matchAll(/T\["([^"]+)"\]/g)) keys.add(m[1]);
  const missing = [];
  for (const [f, s] of code) {
    for (const m of s.matchAll(/xgui\.add(?:Module|SettingModule|SubModule)\(\s*"([^"]+)"/g)) {
      if (!keys.has("tab_" + m[1])) missing.push(m[1] + " at " + f);
    }
  }
  check("every registered panel has a tab label", missing.length === 0, missing.join("; "));
}

/* 18. No command name is registered twice.

       A second registration of the same name replaces the first, so the command that survives is
       whichever file loaded last. A name followed by .. is a prefix rather than a name, which is
       how xlib builds one hook name per control, so those are excluded. */
{
  const seen = new Map();
  const dupes = [];
  for (const [f, s] of code) {
    const note = (k) => {
      if (seen.has(k)) dupes.push(k + ": " + seen.get(k) + " and " + f);
      else seen.set(k, f);
    };
    for (const m of s.matchAll(/ulx\.command\(\s*[^,]+,\s*"([^"]+)"\s*[,)]/g)) note("ulx " + m[1]);
    for (const m of s.matchAll(/concommand\.Add\(\s*"([^"]+)"\s*[,)]/g)) note("concommand " + m[1]);
    for (const m of s.matchAll(/xgui\.addCmd\(\s*"([^"]+)"\s*[,)]/g)) note("_xgui " + m[1]);
  }
  check("no command name is registered twice", dupes.length === 0, dupes.join("; "));
}

/* 19. Every network channel is declared, and none is declared unused.

       A channel that is used but never declared gets a pooled string index the other side does
       not know, so the message is dropped. A channel declared but never used is a leftover,
       usually from a rename; this is how ulx_coord_display and ulx_community_deafen were found. */
{
  const declared = new Map();
  const used = new Map();
  for (const [f, s] of code) {
    for (const m of s.matchAll(/util\.AddNetworkString\(\s*"([^"]+)"/g)) declared.set(m[1], f);
    for (const m of s.matchAll(/net\.(?:Start|Receive)\(\s*"([^"]+)"/g)) used.set(m[1], f);
  }
  const undeclared = [...used].filter(([k]) => !declared.has(k));
  const unused = [...declared].filter(([k]) => !used.has(k));
  check("every network channel is declared", undeclared.length === 0,
    undeclared.map(([k, f]) => k + " used at " + f).join("; "));
  check("no network channel is declared and unused", unused.length === 0,
    unused.map(([k, f]) => k + " declared at " + f).join("; "));
}

/* 20. Hook names are unique per event, with the event resolved through the HOOK_ constants.

       Two things make a naive version wrong. xlib registers one ULibReplicatedCvarChanged hook
       per control as "XLIB_" .. cvar, so a literal prefix that repeats is a prefix, not a name.
       And eighteen registrations name their event with a constant such as ulx.HOOK_ULXDONELOADING
       rather than a string, two of which, ULXLoaded and UCLAccessRegistered, appear nowhere as a
       literal; without resolving them those hooks were invisible to this check and to the
       trigger tree. */
{
  const hookConst = new Map();
  for (const [, s] of code) {
    for (const m of s.matchAll(/\b((?:ULib|ulx)\.HOOK_\w+)\s*=\s*"([^"]+)"/g)) hookConst.set(m[1], m[2]);
  }
  const seen = new Map();
  const dupes = [];
  for (const [f, s] of code) {
    for (const m of s.matchAll(/hook\.Add\(\s*("([^"]+)"|((?:ULib|ulx)\.HOOK_\w+))\s*,\s*"([^"]+)"\s*[,)]/g)) {
      const ev = m[2] !== undefined ? m[2] : (hookConst.get(m[3]) || m[3]);
      const k = ev + "|" + m[4];
      if (seen.has(k)) dupes.push(k + ": " + seen.get(k) + " and " + f);
      else seen.set(k, f);
    }
  }
  check("no duplicate hook names", dupes.length === 0, dupes.slice(0, 6).join("; "));
}

/* 21. Every namespaced symbol that is called is defined somewhere that loads.

       Three things make a naive version of this useless, and all three cost a verification round
       when this check was first written:

         local x = ULib.ucl   then   x.query(...)          an alias, resolved before comparing
         ULib.kickban = ULib.ban                           a plain assignment, not "= function"
         ULib.getDatabase and ULib.getDatabase(...)        a guarded call, which cannot fail

       With all three handled, the tree has zero undefined symbols. */
{
  const NS = "ulx|ULib|xgui|xlib|ULX_STATS";
  const nsOk = (n) => new RegExp("^(" + NS + ")(\\.|$)").test(n);
  const defined = new Set();
  const called = new Map();
  const guarded = new Set();
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    /* Aliases, including chains such as local a = ULib.ucl then local b = a.cmds. */
    const alias = new Map();
    for (let pass = 0; pass < 3; pass++) {
      for (const m of s.matchAll(/\blocal\s+([\w\s,]+?)\s*=\s*([^\n]+)/g)) {
        const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
        const vals = m[2].split(",").map((x) => x.trim());
        names.forEach((n, i) => {
          const v = (vals[i] || vals[0] || "").trim().replace(/\s.*$/, "");
          const head = v.split(".")[0];
          const rest = v.slice(head.length);
          if (new RegExp("^(" + NS + ")$").test(head)) alias.set(n, head + rest);
          else if (alias.has(head)) alias.set(n, alias.get(head) + rest);
        });
      }
    }
    /* An assignment may follow then on the same line, which is how ulx/init.lua installs */
    /* ULib.consoleCommand at boot. Only comparison operators are excluded. */
    const resolve = (name) => { const head = name.split(".")[0]; return alias.has(head) ? alias.get(head) + name.slice(head.length) : name; };
    for (const m of s.matchAll(/(?<![=<>~])\b([A-Za-z_][\w.:]*)\s*=\s*(?!=)/g)) {
      /* local TL = xgui.T reads; it does not define xgui.T. Without this the alias line
         itself was counted as a definition and renaming the real one stayed green. */
      if (/\blocal\s+[\w\s,]*$/.test(s.slice(Math.max(0, m.index - 16), m.index))) continue;
      const n = resolve(m[1].replace(":", "."));
      if (nsOk(n)) defined.add(n);
    }
    for (const m of s.matchAll(/(?:^|\n)\s*(?:local\s+)?function\s+([\w.:]+)/g)) {
      const n = resolve(m[1].replace(":", "."));
      if (nsOk(n)) defined.add(n);
    }
    for (const m of s.matchAll(/function\s+([\w]+):([\w]+)\s*\(/g)) {
      const n = resolve(m[1] + "." + m[2]);
      if (nsOk(n)) defined.add(n);
    }
    s.split("\n").forEach((l, i) => {
      for (const m of l.matchAll(new RegExp("\\b((" + NS + ")(?:\\.[\\w]+)+)\\s+and\\s+\\1\\s*\\(", "g"))) guarded.add(m[1]);
      /* Lua calls with ( ), with { }, or with a string. xlib.makelabel{ ... } is the second */
      /* form; missing it left the whole xlib factory set unverifiable. */
      /* Lua also calls with a bare string, but that form is not used here, and matching it
         would read every hook name and URL that happens to contain a dotted identifier as a
         call. Only ( and { are matched. */
      for (const m of l.matchAll(new RegExp("\\b((" + NS + ")(?:\\.[\\w]+)+)\\s*[({]", "g"))) {
        if (!called.has(m[1])) called.set(m[1], []);
        called.get(m[1]).push(f + ":" + (i + 1));
      }
    });
  }
  /* No parent escape. ulx is assigned once as a table, so treating a defined parent as proof
     would make every ulx.foo call look satisfied, which is exactly how the first version of
     this check was blind: renaming a definition left it green. A call needs the symbol. */
  const missing = [...called].filter(([n]) => !defined.has(n) && !guarded.has(n));
  check("every called symbol is defined", missing.length === 0,
    missing.map(([n, w]) => n + " called at " + w[0]).join("; "));
}


/* 22. The labels that cannot follow a language switch do not grow.

       Three mechanisms decide whether a label follows a switch, and all three are counted here
       so a regression is visible rather than discovered by a user:

         a plain label registers by its own text and re-renders from its key
         a concatenation registers as a shape and is rebuilt part by part
         a colliding string keeps its wording instead of risking the wrong translation

       The third is the only unavoidable one. The number is held to what ulx_lang_collisions
       implies, so adding a call site whose key collides fails here rather than silently showing
       the wrong language. */
{
  const zh = new Map();
  for (const m of (FILES.get("ulx/language/zh-cn.lua") || "").matchAll(/T\["([^"]+)"\]\s*=\s*"((?:[^"\\]|\\.)*)"/g)) zh.set(m[1], m[2]);
  const collisions = new Set();
  for (const m of (FILES.get("ulx/language/collisions.lua") || "").matchAll(/\["((?:[^"\\]|\\.)*)"\]\s*=\s*true/g)) collisions.add(m[1].replace(/\\(.)/g, "$1"));
  const seen = new Map();
  const blocked = [];
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    s.split("\n").forEach((l, i) => {
      for (const m of l.matchAll(/(?:xgui\.T|ULib\.ulx_lang\.T)\(\s*"([^"]+)"/g)) {
        const text = zh.get(m[1]);
        if (text === undefined) continue;
        const prev = seen.get(text);
        if (prev && prev !== m[1] && collisions.has(text)) blocked.push(m[1] + " at " + f + ":" + (i + 1));
        else if (!prev) seen.set(text, m[1]);
      }
    });
  }
  /* The collision list holds 13 such sites today. A new one means a label that would show the
     wrong language, so it should be looked at rather than absorbed. */
  const CAP = 13;
  check("collision blocked labels stay within the recorded count", blocked.length <= CAP,
    blocked.length + " blocked, cap " + CAP + ": " + blocked.slice(0, 5).join("; "));
}


/* 23. Every tab label belongs to a panel that exists.

       The forward direction is checked too, that every registered panel has a tab label. This is
       the other way round, and it is what found two panels whose interface was written but never
       connected: tab_bhop and tab_coord are defined in all four dictionaries, bhop also has
       twenty four translated strings and a thirty line server side target validator, and no
       addModule call names either of them.

       Those two are listed as known, because restoring a panel is a product decision rather than
       a defect fix and the strings are worth keeping until it is made. A third one fails here.
       The same shape found the AI bot panel, which was the reverse case: registered with no tab
       label at all. */
{
  /* coord still has no panel. bhop does now, so it came off this list. */
  /* Both panels exist now. This list is empty; a tab label with no module fails the check. */
  const KNOWN_MISSING = [];
  const keys = new Set();
  for (const m of (FILES.get("ulx/language/zh-cn.lua") || "").matchAll(/T\["(tab_[^"]+)"\]/g)) keys.add(m[1]);
  const have = new Set();
  for (const [, s] of code) {
    for (const m of s.matchAll(/xgui\.add(?:Module|SettingModule|SubModule)\(\s*"([^"]+)"/g)) have.add("tab_" + m[1]);
  }
  /* The AI bot panel names its own sub tabs with these keys rather than being one itself. */
  /* A key also counts as satisfied when any file mentions it as a literal, because the AI bot
     panel names its own sub tabs that way. The boundary: this verifies that a label is not
     completely orphaned, not that a panel exists. Renaming a module leaves its tab key in the
     module order list, so that mutation is not caught here. What it does catch is a panel whose
     strings were written and then never connected at all, which is the bhop and coord case. */
  const usedLiteral = new Set();
  /* The language files define every one of these keys, so they must not count as callers;
     including them made every key look used and this check could never fail. Found by mutation
     testing: removing the bhop addModule left it green. */
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    for (const m of s.matchAll(/"((?:tab_)[^"]+)"/g)) usedLiteral.add(m[1]);
  }
  const orphans = [...keys].filter((k) => !have.has(k) && !usedLiteral.has(k) && !KNOWN_MISSING.includes(k));
  check("every tab label belongs to a panel", orphans.length === 0,
    orphans.join(", ") + "   (known missing: " + KNOWN_MISSING.join(", ") + ")");
}


/* 24. No new dictionary key is added without a caller.

       A key with no caller is a string written for a feature and then not connected. Measured:
       171 of 1564 keys, twelve per cent of the dictionary, are referenced by nothing.

       A prefix that appears as a literal, such as "itm_" in "itm_" .. class, marks a family the
       code builds dynamically, and those keys are excluded. Without that rule the count is 327
       and almost all of the extra are false.

       The cap is 171, which is what this check reports. Take the number from here rather than
       from a separate script: this one strips comments, and a key mentioned only in a comment
       has no caller, so a hand count over raw text comes out low. */
{
  const dict = FILES.get("ulx/language/zh-cn.lua") || "";
  const keys = [...dict.matchAll(/T\["([^"]+)"\]/g)].map((m) => m[1]);
  let body = "";
  for (const [f, s] of code) { if (!f.startsWith("ulx/language/")) body += s + "\n"; }
  const family = (k) => k.split("_")[0] + "_";
  const dynamic = new Set();
  for (const k of keys) if (body.includes("\"" + family(k) + "\"")) dynamic.add(family(k));
  const orphans = keys.filter((k) => !body.includes("\"" + k + "\"") && !dynamic.has(family(k)));
  const CAP = 171;
  check("no new dictionary key is added without a caller", orphans.length <= CAP,
    orphans.length + " keys referenced by nothing, cap " + CAP +
    ". Recent ones: " + orphans.slice(0, 6).join(", "));
}


/* 25. No new user visible Chinese literal is added to the code.

       Every string the player reads should come from the dictionary, so that it follows a
       language switch. A Chinese literal in the code does not. Measured: 103 such
       literals, over twenty four files, the largest being the log config help in server/log.lua,
       the import panel labels in xgui/server/sv_import.lua, and the error messages in
       modules/sh/user.lua.

       Three kinds are excluded because they are not user facing text to translate:

         ulx/items/          item display names. The panel looks up itm_<class> first and the
                             literal is the fallback for an item with no key.
         ulx/server/data.lua default contents of the config files the owner edits.
         ulx/shared/ulx4_ext.lua   input parsing, which must accept the word in every language.

       The cap is the measured 103. It can only fall, so the next one added is visible.
       A hand count of the same thing comes out lower, because it strips only line comments and
       this check strips --[[ ]] blocks as well. Three times now a script of mine reported a
       number the gate disagreed with, and three times the gate was right; take both counts from
       here.
       Fixing the existing ones means writing new keys in four languages, which is translation
       rather than wiring, so it is recorded in the loss document instead. */
{
  const known = new Set();
  for (const m of (FILES.get("ulx/language/zh-cn.lua") || "").matchAll(/T\["[^"]+"\]\s*=\s*"((?:[^"\\]|\\.)*)"/g)) known.add(m[1]);
  const EXCLUDE = ["ulx/items/", "ulx/server/data.lua", "ulx/shared/ulx4_ext.lua"];
  let n = 0;
  const worst = new Map();
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    if (EXCLUDE.some((x) => f.startsWith(x))) continue;
    for (const m of s.matchAll(/"([^"]*[\u4e00-\u9fff][^"]*)"/g)) {
      if (known.has(m[1])) continue;
      n++;
      worst.set(f, (worst.get(f) || 0) + 1);
    }
  }
  const top = [...worst].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f, c]) => f + " " + c).join(", ");
  const CAP = 103;
  check("no new user visible Chinese literal", n <= CAP, n + " literals, cap " + CAP + ". Most in: " + top);
}


/* 26. The count of player facing Chinese literals, with console output and config defaults out.

       Check 25 counts every Chinese literal that has no dictionary entry. That figure includes
       two kinds that are not text a player reads: statements whose whole point is console output,
       such as Msg( "..." ), and the default contents the MOTD generator writes into the config,
       which the owner then edits, exactly like the defaults in server/data.lua.

       This counts the rest, which is the number that matters. Measured: 73 literals over
       15 files. Check 25 keeps its own cap so the wider number cannot grow either. */
{
  const known = new Set();
  for (const m of (FILES.get("ulx/language/zh-cn.lua") || "").matchAll(/T\["[^"]+"\]\s*=\s*"((?:[^"\\]|\\.)*)"/g)) known.add(m[1]);
  const EXCLUDE = ["ulx/items/", "ulx/server/data.lua", "ulx/shared/ulx4_ext.lua"];
  const CONSOLE = /^\s*(Msg|print|ErrorNoHalt)\s*\(/;
  let n = 0;
  const worst = new Map();
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    if (EXCLUDE.some((x) => f.startsWith(x))) continue;
    const isDefaults = f === "ulx/xgui/settings/server.lua";
    for (const line of s.split("\n")) {
      const texts = [...line.matchAll(/"([^"]*[\u4e00-\u9fff][^"]*)"/g)].map((m) => m[1]).filter((x) => !known.has(x));
      if (!texts.length) continue;
      if (CONSOLE.test(line) || isDefaults) continue;
      n += texts.length;
      worst.set(f, (worst.get(f) || 0) + texts.length);
    }
  }
  const top = [...worst].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f, c]) => f + " " + c).join(", ");
  const CAP = 73;
  check("no new player facing Chinese literal", n <= CAP, n + " literals, cap " + CAP + ". Most in: " + top);
}


/* 27. Every file balances its block keywords, once strings and comments are out of the way.

       I split a function in half while inserting a relay, by looking for the first line that was
       exactly "end" and getting an inner one. Lint caught that, but two counting mistakes behind
       it had already cost several attempts at finding function ends, so both are written down.

         for x in y do opens ONE block, not two. Counting the for and the do separately made
         every span run long.

         Strings and comments have to go first. Counting raw text made the English dictionary look
         like it had ninety unbalanced ends, because its values are sentences that contain words
         like end, and userhelp.lua and data.lua did the same through their long strings.

       With both fixed every one of the 127 files balances. */
{
  const stripStrings = (src) => {
    let out = "", i = 0;
    while (i < src.length) {
      if (src[i] === "-" && src[i + 1] === "-") {
        const m = src.slice(i).match(/^--\[(=*)\[/);
        if (m) { const close = "]" + m[1] + "]"; const j = src.indexOf(close, i); i = j < 0 ? src.length : j + close.length; out += " "; continue; }
        const j = src.indexOf("\n", i); i = j < 0 ? src.length : j; continue;
      }
      if (src[i] === "\"" || src[i] === "'") {
        const q = src[i]; i++;
        while (i < src.length) { if (src[i] === "\\") { i += 2; continue; } if (src[i] === q) { i++; break; } i++; }
        out += "\"\" "; continue;
      }
      if (src[i] === "[" && /^\[(=*)\[/.test(src.slice(i))) {
        const m = src.slice(i).match(/^\[(=*)\[/); const close = "]" + m[1] + "]";
        const j = src.indexOf(close, i); i = j < 0 ? src.length : j + close.length; out += "\"\" "; continue;
      }
      out += src[i]; i++;
    }
    return out;
  };
  const opensBlock = (t) => {
    let c = (t.match(/\b(function|if|for|while)\b/g) || []).length;
    if (/\bdo\b/.test(t) && !/\b(for|while)\b/.test(t)) c += 1;
    return c;
  };
  const closesBlock = (t) => (t.match(/\bend\b/g) || []).length;
  const bad = [];
  for (const [f, s] of FILES) {
    let d = 0;
    for (const line of stripStrings(s).split("\n")) d += opensBlock(line) - closesBlock(line);
    if (d !== 0) bad.push(f + " off by " + d);
  }
  check("every file balances its block keywords", bad.length === 0, bad.slice(0, 6).join("; "));
}


/* 28. The bhop global convar default stays off.

       All four dictionaries say the same thing in bhop_xgui_info: bhop applies only to the
       selected players by default, and the legacy behaviour of rewriting sv_airaccelerate
       requires the owner to enable it explicitly. The default was 1, which did the opposite:
       enabling bhop for one player rewrote sv_airaccelerate, sv_maxspeed and sv_gravity for
       everyone on the server, taking gravity from 600 to 800.

       The per player path does not depend on it. applyPhysics sets run, walk, jump, gravity and
       stepsize on the player, and the SetupMove hooks lift the cap through the move data rather
       than the entity. Turning the global path off changes nothing for the player who was
       granted bhop; it only stops the side effects on everyone else.

/* 28. The bhop module does not touch any convar.

       It used to write seven global engine values, sv_airaccelerate, sv_maxspeed, sv_accelerate,
       sv_friction, sv_stopspeed, sv_gravity and sv_stepsize, and it preset per player run, walk,
       jump, gravity and step size. The owner rejected that twice: the module provides one thing,
       holding the jump key keeps jumping, and the movement values belong to the server and to the
       game mode. A Counter-Strike: Source server already has the physics it wants and TTT, Murder
       and Hidden each have their own, so writing those values here fights the mode on every
       server that mounts the addon.

/* 28. The bhop module raises the four air cvars, and nothing else.

       The owner rejected the old behaviour twice: it wrote seven engine values and preset per player
       run, walk, jump, gravity and step size. What he asked for instead is that bhop raises the
       values that air turning actually depends on, and leaves the mode alone otherwise.

       The four are the ones that differ from the engine defaults, measured against Valve
       source-sdk-2013 src/game/shared/movevars_shared.cpp:

         sv_airaccelerate 10 -> 2000    sv_maxspeed  320 -> 10000
         sv_accelerate    10 -> 5       sv_stopspeed 100 -> 75

       sv_friction, sv_gravity and sv_stepsize appear in the same reference recipe and are not
       written, because the reference values are the engine defaults and setting them changes
       nothing.

       Banned here: any player movement setter, which is what the owner called presetting values,
       and the slope projection, which simulated the rngfix plugin instead of using it. */
{
  const s = (FILES.get("ulx/modules/sh/bhop.lua") || "").replace(/--\[\[[\s\S]*?\]\]/g, "").replace(/--[^\n]*/g, "");
  const banned = [];
  for (const m of ["SetRunSpeed", "SetWalkSpeed", "SetJumpPower", "SetStepSize", "GetRunSpeed", "GetWalkSpeed", "ClipVelocity"]) {
    if (new RegExp("[:.]" + m + "\\s*\\(").test(s)) banned.push(m);
  }
  /* SetGravity and SetMaxSpeed on a player entity are the same kind of preset. mv:SetMaxSpeed is a
     per move field rather than the entity, and the current module does not call either. */
  if (/ply[:.]SetGravity\s*\(/.test(s)) banned.push("ply:SetGravity");
  if (/ply[:.]SetMaxSpeed\s*\(/.test(s)) banned.push("ply:SetMaxSpeed");

  const raised = [...s.matchAll(/RunConsoleCommand\(\s*engine|\{\s*"(sv_[a-z]+)",\s*"ulx_bhop_/g)].length;
  const companion = (s.match(/local COMPANION = \{/) !== null);
  check("the bhop module sets only the air cvars", banned.length === 0 && companion,
    banned.length ? "bhop.lua calls " + banned.join(", ") : (companion ? "" : "the companion table is gone"));
}


/* 29. A table entry guarded outside a timer is guarded inside it too.

       The colour restore hooks read playerColors[ply] inside a timer whose guard sat outside it.
       Between the two the entry can be cleared, by ulx color setting the target back to white,
       so the timer read nil and applyColor errored on vec.x. Reproduced in Node with the same
       structure before fixing it.

       This looks for the shape directly: a line of the form if T[k] then immediately before a
       timer whose body mentions T[k] without checking it. Reading it into a local before the
       timer is fine, so a body that never indexes the table does not match. */
{
  const bad = [];
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    const lines = s.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const g = lines[i].match(/^\s*if\s+([A-Za-z_][\w.]*)\[([^\]]+)\]\s+then\s*$/);
      if (!g) continue;
      const [, tbl, key] = g;
      /* The timer may start on the next line or the one after. */
      for (let k = i + 1; k <= i + 2 && k < lines.length; k++) {
        if (!/timer\.(Simple|Create)\(/.test(lines[k])) continue;
        /* Collect the body up to the matching close on the same or following lines. */
        const body = lines.slice(k, k + 3).join(" ");
        const read = new RegExp(tbl.replace(/\./g, "\\.") + "\\[" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\]");
        if (!read.test(body)) continue;
        const guardedInside = new RegExp(tbl.replace(/\./g, "\\.") + "\\[" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\]\\s+then").test(body);
        if (!guardedInside) bad.push(f + ":" + (k + 1) + " reads " + tbl + "[" + key.trim() + "] inside a timer guarded outside");
      }
    }
  }
  check("a table entry guarded outside a timer is guarded inside it", bad.length === 0, bad.slice(0, 4).join("; "));
}


/* 30. No behaviour is derived from the text of a translated label.

       The time argument control built its value string from the first character of the interval
       label and converted back to minutes by matching that character. That works in English and
       nowhere else, so in Chinese a five hour ban became five minutes. Both readers index arrays
       by the combobox selection now.

       Two shapes are checked. One is a translation call immediately followed by a substring of
       its result. The other is a translation compared against a string literal, which can only
       be equal in one language.

       Comparing one translation against another is not flagged. That is how a widget finds its
       own entry: the combobox value is the label that was put into it, so comparing the two is
       self consistent in every language. Four sites do that today and all four are correct. */
{
  const bad = [];
  const T = /(?:ULib\.ulx_lang\.T|L\.T|Tsv|Tu|xgui\.T|\bT)\(\s*"[^"]+"\s*\)/;
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    const lines = s.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const m = line.match(T);
      /* The translated label usually lives in a widget value rather than in a direct call, so
         a substring of one is the same defect one step removed. Checked before the translation
         lookup below, because such a line has no direct call to match. */
      if (/:GetValue\(\):sub\(/.test(line)) {
        bad.push(f + ":" + (i + 1) + " takes a substring of a widget value");
        continue;
      }
      if (!m) continue;
      const before = line.slice(0, line.indexOf(m[0]));
      const after = line.slice(line.indexOf(m[0]) + m[0].length);
      if (/^\s*:sub\(/.test(after)) {
        bad.push(f + ":" + (i + 1) + " takes a substring of a translated string");
        continue;
      }
      /* Compared against a plain string literal, on either side. */
      if (/^\s*(==|~=)\s*"/.test(after) || /"\s*(==|~=)\s*$/.test(before)) {
        bad.push(f + ":" + (i + 1) + " compares a translated string against a literal");
      }
    }
  }
  check("no behaviour is derived from the text of a translated label", bad.length === 0, bad.slice(0, 4).join("; "));
}

/* 31. A combobox option index is read with GetSelectedID, never with GetSelected.

       garrysmod/lua/vgui/dcombobox.lua has two readers. GetSelectedID returns self.selected, the
       option number, and AddChoice assigns it with table.insert, so it is the 1 based index into
       the choices. GetSelected returns GetOptionText and GetOptionData, the label and the data,
       not a number.

       A DListView also has GetSelected and returns a table of selected rows, which is why this
       cannot simply flag every call. Three shapes are checked, all of them places where a number
       is required: a GetSelected result passed to ChooseOptionID, a GetSelected result written to
       the network as an integer, and a GetSelected result kept in a local and then used to index a
       divisor, suffix or sensiblemax array.

       The first version of this check only looked at the local variable shape. It therefore missed
       net.WriteUInt( modeBox:GetSelected() or 1, 8 ) in the coord panel, which is the same defect
       written inline. That panel is mine, and self review found it, not this check. */
{
  const bad = [];
  const scalar = /(?:WriteUInt|WriteInt|ChooseOptionID|SetValue|SetNumber)\([^)]*:GetSelected\(\s*\)/;
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    const lines = s.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (scalar.test(line)) {
        bad.push(f + ":" + (i + 1) + " passes a GetSelected result where a number is required");
        continue;
      }
      const m = line.match(/local\s+(\w+)\s*=\s*[\w.]+:GetSelected\(\s*\)/);
      if (!m) continue;
      const name = m[1];
      const window = lines.slice(i, i + 8).join(" ");
      if (new RegExp("ChooseOptionID\\(\\s*" + name + "\\s*\\)").test(window)) {
        bad.push(f + ":" + (i + 1) + " keeps " + name + " from GetSelected and passes it to ChooseOptionID");
      } else if (new RegExp("(divisor|unitSuffix|sensiblemax)\\[\\s*" + name + "\\s*\\]").test(window)) {
        bad.push(f + ":" + (i + 1) + " keeps " + name + " from GetSelected and indexes an array with it");
      }
    }
  }
  check("a combobox option index is read with GetSelectedID", bad.length === 0, bad.slice(0, 4).join("; "));
}


/* 32. The ban list page size is the same on the client and on the server.

       The client divides the ban count by the page size to get the page count, and the server
       multiplies the page number by the same number to find the first entry to send. Both use 17
       and neither has a name for it. Changing one without the other would leave the client asking
       for pages the server does not have, or the server sending entries the client never shows,
       and nothing would report an error.

       This reads both numbers out of the source and compares them. It does not require them to be
       a named constant, only to agree. */
{
  const client = FILES.get("ulx/xgui/bans.lua") || "";
  const server = FILES.get("ulx/xgui/server/sv_bans.lua") || "";
  const c = client.match(/ceil\(\s*count\s*\/\s*(\d+)\s*\)/);
  const s = server.match(/firstEntry\s*=\s*\(\s*page\s*-\s*1\s*\)\s*\*\s*(\d+)/);
  check("the ban list page size agrees on both sides",
    c && s && c[1] === s[1],
    "client " + (c ? c[1] : "not found") + ", server " + (s ? s[1] : "not found"));
}


/* 33. Every method called exists, either in the Garry's Mod API or in this tree.

       The API surface comes from luttje/glua-api-snippets release 2026-09-28_17-43-07, scraped
       from wiki.facepunch.com/gmod, and is frozen into gmod-api-surface.json beside this file so
       the check needs no download. It holds 4623 method names and 5537 namespace functions.

       This is the check that would have caught what the regex checks could not. Two bugs in this
       tree were found by reading instead: GetOptionsCount does not exist on a DComboBox, which
       has eighteen methods and not that one, and EndWang does not exist on anything. Every other
       check in this file was blind to both.

       KNOWN lists names that are neither engine nor addon on purpose. Each carries a reason, and
       every reason names a file that can be read to confirm it. */
{
  /* The surface file sits beside the gate in design/ and is copied next to it in tools/. Search
     both. If neither has it, fail this check with a message rather than throwing, because a throw
     here takes the whole run down with no output at all. That is exactly what happened the first
     time: verified in design/, then deployed to tools/, where the lookup threw before anything
     printed and the gate exited 1 in silence. */
  const here = path.dirname(process.argv[1]);
  const candidates = [
    path.join(here, "gmod-api-surface.json"),
    path.join(here, "..", "design", "gmod-api-surface.json"),
  ];
  let surface = null;
  for (const c of candidates) { if (fs.existsSync(c)) { surface = JSON.parse(fs.readFileSync(c, "utf8")); break; } }
  if (!surface) {
    check("every method called exists in the API or in this tree", false,
      "gmod-api-surface.json not found; tried " + candidates.join(" and "));
  } else {
    const known = new Set(surface.methods || []);
    const KNOWN = {
      TextItem: "a container method that exists nowhere; the import panel is recorded as half finished",
      TextItemColor: "same container, in the same file",
      ClearControls: "same container, in the same file",
      Checkbox: "same container; DForm has CheckBox with a capital B and this is not a DForm",
      IsSandboxDerived: "a gamemode field in community.lua, called with a colon, not a class method",
    };
    const defined = new Set();
    for (const [, s] of FILES) {
      for (const m of s.matchAll(/function\s+[\w.]+[.:](\w+)\s*\(/g)) defined.add(m[1]);
      for (const m of s.matchAll(/[.:](\w+)\s*=\s*function/g)) defined.add(m[1]);
      for (const m of s.matchAll(/AccessorFunc\(\s*\w+\s*,\s*"\w+"\s*,\s*"(\w+)"/g)) defined.add(m[1]);
    }
    const bad = new Map();
    for (const [f, s] of code) {
      if (f.startsWith("ulx/language/")) continue;
      const lines = s.split("\n");
      for (let i = 0; i < lines.length; i++) {
        for (const m of lines[i].matchAll(/[\w\)\]]:([A-Za-z_]\w*)\s*\(/g)) {
          if (known.has(m[1]) || defined.has(m[1]) || KNOWN[m[1]]) continue;
          if (!bad.has(m[1])) bad.set(m[1], f + ":" + (i + 1));
        }
      }
    }
    const list = [...bad].map(([n, at]) => n + " at " + at);
    check("every method called exists in the API or in this tree", list.length === 0, list.slice(0, 5).join("; "));
  }
}


/* 34. Every namespace call exists, in the Garry's Mod API, in ULib, or in this tree.

       The method check above covers obj:Method(). This covers ns.Function(), which is the other
       half: net.WriteUInt, util.TraceLine, table.Count and the rest.

       The regex needs a negative lookbehind. Without it, ULib.table.DeepCopy( matches as
       table.DeepCopy, which is not a name anything defines, and seven working calls were reported
       as missing the first time this ran. Reading the file showed they are ULib.table functions,
       defined twenty lines further down.

       ULib extensions count as existing, so the check loads reference/ulib-master when it can and
       otherwise trusts the addon own definitions. */
{
  const here2 = path.dirname(process.argv[1]);
  let surface2 = null;
  for (const c of [
    path.join(here2, "gmod-api-surface.json"),
    path.join(here2, "..", "design", "gmod-api-surface.json"),
  ]) { if (fs.existsSync(c)) { surface2 = JSON.parse(fs.readFileSync(c, "utf8")); break; } }
  if (!surface2) {
    check("every namespace call exists", false, "gmod-api-surface.json not found beside " + here2);
  } else {
    const ns = new Set(surface2.namespaces || []);
    const roots = new Set([...ns].map((n) => n.split(".")[0]));
    /* Anything this tree defines, plus anything ULib defines, plus the language files. */
    const own = new Set();
    for (const [, s] of FILES) {
      /* A definition written with a colon and a call written with a dot are the same name, so
         both separators are normalised. Without this, ulx:populateKickReasons() was recorded as
         that and the call ulx.populateKickReasons() looked undefined. */
      const add = (n) => { own.add(n); own.add(n.replace(/:/g, ".")); own.add(n.replace(/\./g, ":")); };
      for (const m of s.matchAll(/function\s+([\w.:]+)[.:]/g)) add(m[1].replace(/[.:][^.:]*$/, ""));
      for (const m of s.matchAll(/function\s+([\w.]+)[.:](\w+)/g)) add(m[1] + "." + m[2]);
      for (const m of s.matchAll(/([\w.]+)[.:](\w+)\s*=\s*function/g)) add(m[1] + "." + m[2]);
      for (const m of s.matchAll(/([\w.]+)\s*=\s*\{/g)) add(m[1]);
    }
    /* Only engine namespaces count as roots. Adding every table this tree assigns would pull in
       self, v and other locals, and then self.ValueUpdated() reads as a namespace call. */
    for (const kw of ["self", "v", "t", "s", "n", "p", "r", "x", "e", "b", "a", "o"]) roots.delete(kw);
    /* ULib ships its own namespace members; load them if the reference is present. */
    const ulib = path.join(here2, "..", "reference", "ulib-master", "lua");
    if (fs.existsSync(ulib)) {
      const stack = [ulib];
      while (stack.length) {
        const d = stack.pop();
        for (const e of fs.readdirSync(d)) {
          const q = path.join(d, e);
          if (fs.statSync(q).isDirectory()) { stack.push(q); continue; }
          if (!e.endsWith(".lua")) continue;
          for (const m of fs.readFileSync(q, "utf8").matchAll(/function\s+([\w.]+)[.:]/g)) own.add(m[1]);
        }
      }
    }
    const bad = new Map();
    for (const [f, s] of code) {
      if (f.startsWith("ulx/language/")) continue;
      const lines = s.split("\n");
      for (let i = 0; i < lines.length; i++) {
        for (const m of lines[i].matchAll(/(?<![\w.])([a-z_][\w]*)\.([A-Za-z_]\w*)\s*\(/g)) {
          const full = m[1] + "." + m[2];
          if (!roots.has(m[1])) continue;
          if (ns.has(full) || own.has(full)) continue;
          if (!bad.has(full)) bad.set(full, f + ":" + (i + 1));
        }
      }
    }
    const list = [...bad].map(([n, at2]) => n + " at " + at2);
    check("every namespace call exists", list.length === 0, list.slice(0, 5).join("; "));
  }
}


/* 35. No enum constant is a near miss of a real one.

       A misspelled enum is silent: IN_JUMPP or MOVETYPE_WALk evaluates to nil, and a nil passed
       to a bitwise call or a comparison is either an error or, worse, a branch that quietly takes
       the wrong path. Grepping for names the enum file does not have is useless, because most
       upper case words in this tree are SQL inside strings, English inside help text, or weapon
       names. Stripping strings first cuts 294 candidates to 157.

       What is checked is the narrow and precise shape: an identifier whose edit distance from a
       real enum name is one, meaning a typo or a missing letter. The addon own constants, such as
       ACCESS_ADMIN and HOOK_UCLAUTH, are not near misses of anything.

       Measured on this tree: zero. That is the result, not a reason to skip the check. */
{
  const here3 = path.dirname(process.argv[1]);
  let s3 = null;
  for (const c of [
    path.join(here3, "gmod-api-surface.json"),
    path.join(here3, "..", "design", "gmod-api-surface.json"),
  ]) { if (fs.existsSync(c)) { s3 = JSON.parse(fs.readFileSync(c, "utf8")); break; } }
  const enums = new Set((s3 && s3.enums) || []);
  if (!enums.size) {
    check("no enum constant is a near miss", false, "the enum list is missing from gmod-api-surface.json");
  } else {
    /* Strings and comments have to go. Without that, SQL keywords and help text swamp this. */
    const stripAll = (src) => {
      let out = "", i = 0;
      while (i < src.length) {
        if (src[i] === "-" && src[i + 1] === "-") {
          const m = src.slice(i).match(/^--\[(=*)\[/);
          if (m) { const c = "]" + m[1] + "]"; const j = src.indexOf(c, i); i = j < 0 ? src.length : j + c.length; out += " "; continue; }
          const j = src.indexOf("\n", i); i = j < 0 ? src.length : j; continue;
        }
        if (src[i] === "\"" || src[i] === "'") {
          const q = src[i]; i++;
          while (i < src.length) { if (src[i] === "\\") { i += 2; continue; } if (src[i] === q) { i++; break; } i++; }
          out += "\"\" "; continue;
        }
        if (src[i] === "[" && /^\[(=*)\[/.test(src.slice(i))) {
          const m = src[i].match(/./); const mm = src.slice(i).match(/^\[(=*)\[/); const c = "]" + mm[1] + "]";
          const j = src.indexOf(c, i); i = j < 0 ? src.length : j + c.length; out += "\"\" "; continue;
        }
        out += src[i]; i++;
      }
      return out;
    };
    const one = (a, b) => {
      if (Math.abs(a.length - b.length) > 1 || a === b) return false;
      let i = 0, j = 0, diff = 0;
      while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { i++; j++; continue; }
        if (++diff > 1) return false;
        if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
      }
      return diff + (a.length - i) + (b.length - j) <= 1;
    };
    const seen = new Map();
    for (const [f, s] of code) {
      if (f.startsWith("ulx/language/")) continue;
      stripAll(FILES.get(f) || "").split("\n").forEach((line, i) => {
        /* The harvest starts at an upper case letter and allows lower case after it. The first
           version required all capitals and therefore could not see MOVETYPE_WALk, which is the
           most likely typo shape of all and just as fatal, because it is a nil global too. */
        for (const m of line.matchAll(/\b([A-Z][A-Za-z0-9_]{3,})\b/g)) {
          const name = m[1];
          /* Enum shaped means all capitals, or containing an underscore. Without this the
             harvest picks up ordinary camel case names such as Stop, KeyDown, Kill and Keys,
             which are one edit from TOP, KEY_DOWN, FILL and KEY_S and are not mistakes. This is
             the fourth time in one round that a check was too wide and named working code. */
          if (!/_/.test(name) && name !== name.toUpperCase()) continue;
          if (enums.has(name) || seen.has(name)) continue;
          const upper = name.toUpperCase();
          for (const e of enums) {
            /* Either the same name with the wrong case, or one edit away. */
            if (upper === e || one(upper, e)) { seen.set(name, e + " at " + f + ":" + (i + 1)); break; }
          }
        }
      });
    }
    const list = [...seen].map(([n, at2]) => n + " looks like " + at2);
    check("no enum constant is a near miss", list.length === 0, list.slice(0, 5).join("; "));
  }
}


/* 36. Every all capitals name in the code is an enum, a global, or defined in this tree.

       This is the check that was missing when a commit labelled "every Chinese comment is now
       English" deleted two data lines from bhop.lua and left three uses behind:

         local REQUIRED_CVARS  = { "sv_enablebunnyhopping" }
         local REQUIRED_VALUES = { "1"                     }

       The result was ipairs on a nil at runtime, in game, on the first bhop command. The symbol
       check above could not see it because that one requires a dot: it looks at ulx.foo and
       net.WriteUInt, and a bare local like REQUIRED_CVARS has no dot to match.

       Doing this naively reports almost three hundred names, because most upper case words in a
       Lua addon are SQL inside strings, English inside help text, weapon names, or ordinary
       camel case identifiers. Strings and comments go first, then the definitions have to be
       gathered properly: multiple assignment lists, for loop variables, function parameters, and
       assignments with any prefix. Skipping any of those turns working code into a finding.

       EXTERNAL names come from addons outside this tree. They are all nil guarded. */
{
  const here4 = path.dirname(process.argv[1]);
  let s4 = null;
  for (const c of [
    path.join(here4, "gmod-api-surface.json"),
    path.join(here4, "..", "design", "gmod-api-surface.json"),
  ]) { if (fs.existsSync(c)) { s4 = JSON.parse(fs.readFileSync(c, "utf8")); break; } }
  if (!s4) {
    check("every all capitals name is defined", false, "gmod-api-surface.json not found beside " + here4);
  } else {
    const enums = new Set(s4.enums || []);
    const globals = new Set(s4.globals || []);
    const EXTERNAL = new Set(["ROLE_INNOCENT", "ROLE_TRAITOR", "ROLE_DETECTIVE"]);
    const stripAll = (src) => {
      let out = "", i = 0;
      while (i < src.length) {
        if (src[i] === "-" && src[i + 1] === "-") {
          const m = src.slice(i).match(/^--\[(=*)\[/);
          if (m) { const c = "]" + m[1] + "]"; const j = src.indexOf(c, i); i = j < 0 ? src.length : j + c.length; out += " "; continue; }
          const j = src.indexOf("\n", i); i = j < 0 ? src.length : j; continue;
        }
        if (src[i] === "\"" || src[i] === "'") {
          const q = src[i]; i++;
          while (i < src.length) { if (src[i] === "\\") { i += 2; continue; } if (src[i] === q) { i++; break; } i++; }
          out += "\"\" "; continue;
        }
        if (src[i] === "[" && /^\[(=*)\[/.test(src.slice(i))) {
          const mm = src.slice(i).match(/^\[(=*)\[/); const c = "]" + mm[1] + "]";
          const j = src.indexOf(c, i); i = j < 0 ? src.length : j + c.length; out += "\"\" "; continue;
        }
        out += src[i]; i++;
      }
      return out;
    };
    const defined = new Set();
    const used = new Map();
    for (const [f, raw] of FILES) {
      if (f.startsWith("ulx/language/")) continue;
      const code = stripAll(raw);
      for (const m of code.matchAll(/(?:^|[\n;])\s*(?:local\s+)?([^=\n]+?)\s*=(?!=)/g)) {
        for (const part of m[1].split(",")) { const t = part.trim().replace(/^.*[.\s]/, "").trim(); if (/^[A-Z][A-Z0-9_]{2,}$/.test(t)) defined.add(t); }
      }
      for (const m of code.matchAll(/function\s+[\w.]*[.:]([A-Z][A-Z0-9_]{2,})/g)) defined.add(m[1]);
      for (const m of code.matchAll(/function\s*[\w.:]*\s*\(([^)]*)\)/g)) for (const q of m[1].split(",")) { const t = q.trim(); if (/^[A-Z][A-Z0-9_]{2,}$/.test(t)) defined.add(t); }
      for (const m of code.matchAll(/\bfor\s+([^=\n]+?)\s+(?:=|in)\b/g)) for (const q of m[1].split(",")) { const t = q.trim(); if (/^[A-Z][A-Z0-9_]{2,}$/.test(t)) defined.add(t); }
      code.split("\n").forEach((line, i) => {
        for (const m of line.matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)) {
          if (!used.has(m[1])) used.set(m[1], f + ":" + (i + 1));
        }
      });
    }
    const bad = [...used].filter(([n]) => !enums.has(n) && !globals.has(n) && !defined.has(n) && !EXTERNAL.has(n));
    const list = bad.map(([n, at2]) => n + " at " + at2);
    check("every all capitals name is defined", list.length === 0, list.slice(0, 5).join("; "));
  }
}


/* 37. The four dictionaries agree on how many arguments each key takes.

       This is the check that would have caught a defect the in game info bar showed: the Chinese
       and Russian strings for xgui_infobar had two placeholders while the code passes three, and
       the English and classical ones had three. A string.format with fewer placeholders than
       arguments does not error, it silently drops the extras and every label ends up one value to
       the left. The bar read "ULib v3.81d" because ULib label was showing the ULX value.

       Comparing the dictionaries against each other is the reliable way to see this. Comparing
       against the call site would need to know which function each key feeds, and the same key can
       be used from several places with different argument lists. */
{
  const count = (s) => (s.match(/%[sdifx]/g) || []).length;
  const perKey = new Map();
  for (const [f, s] of FILES) {
    if (!f.endsWith(".lua") || !f.startsWith("ulx/language/")) continue;
    for (const m of s.matchAll(/T\["([^"]+)"\]\s*=\s*"((?:[^"\\]|\\.)*)"/g)) {
      if (!perKey.has(m[1])) perKey.set(m[1], new Map());
      perKey.get(m[1]).set(f.split("/").pop(), count(m[2]));
    }
  }
  const bad = [];
  for (const [k, byFile] of perKey) {
    const nums = new Set(byFile.values());
    if (nums.size > 1) bad.push(k + " has " + [...byFile].map(([f, n]) => f.replace(".lua", "") + "=" + n).join(" "));
  }
  check("the four dictionaries agree on argument counts", bad.length === 0, bad.slice(0, 6).join("; "));
}

/* 38. Every command category named in the code has a translation in every dictionary.

       Categories are passed to ulx.command as a bare string and translated by ULib later, so they
       never appear inside a translation call. The check above collects keys from translation calls
       only, which is why it did not see cat_admin and cat_movement missing from all four
       dictionaries: the in game command tab showed the raw key names as category headers.

       tab_ is collected the same way, because the module system builds tab_ .. name. */
{
  const literals = new Set();
  for (const [f, s] of code) {
    if (f.startsWith("ulx/language/")) continue;
    for (const m of s.matchAll(/"(cat_[a-z_]+|tab_[a-z_]+)"/g)) literals.add(m[1]);
  }
  const bad = [];
  const DICTS = ["zh-cn", "en", "ru", "lzh"];
  for (const name of DICTS) {
    /* collisions.lua also lives under ulx/language but is not a dictionary, so the four are
       named rather than matched by directory. */
    const key = [...FILES.keys()].find((k) => k.endsWith("/" + name + ".lua"));
    if (!key) continue;
    const s = FILES.get(key);
    const have = new Set([...s.matchAll(/T\["(cat_[a-z_]+|tab_[a-z_]+)"\]/g)].map((m) => m[1]));
    const missing = [...literals].filter((k) => !have.has(k));
    if (missing.length) bad.push(name + ".lua missing " + missing.join(","));
  }
  check("every category named in code is translated everywhere", bad.length === 0, bad.slice(0, 4).join("; "));
}


/* 39. Mount detection asks whether content is reachable, not what the engine supports.

       engine.GetGames() returns "all games from which Garry's Mod supports mounting content", a
       capability list compiled into the engine. It is not a statement about this server. Reading it
       as one made a machine with no Counter-Strike: Source report cstrike, dod and portal as
       mounted, and every CS:S weapon registered there: the console line was
       "已挂载: cstrike, dod, portal" on a box that has none of the three.

       The released addon has to answer this for servers it has never seen, so the test is a probe
       file that only that game ships. file.Exists walks every mounted path including VPKs, which is
       the only question that matters: can this content be reached here.

       This check fails if engine.GetGames comes back as a mount test. */
{
  const f = [...code.keys()].find((k) => k.endsWith("ulx/items/init.lua"));
  const s = f ? code.get(f).replace(/--\[\[[\s\S]*?\]\]/g, "").replace(/--[^\n]*/g, "") : "";
  const usesGetGames = /engine\.GetGames/.test(s);
  const hasProbe = /local PROBE\s*=/.test(s);
  check("mount detection probes for content", !usesGetGames && hasProbe,
    usesGetGames ? "engine.GetGames is being used as a mount test" : (hasProbe ? "" : "no probe table"));
}


/* 40. The uphill fix is present, with the constants rngfix uses.

       Source predicts the whole tick, moves the player, and only then finds the collision, so on an
       uphill slope the tick is spent against the surface and the feet catch. rngfix rewinds the
       origin to just before the contact point, which is the mid tick jump the engine would have
       given. The reference server runs it with rngfix_uphill 1.

/* 40. The jump key is pulsed, and the server does not touch it.

       Source jumps on a 0 to 1 transition of the jump key. A key that is simply held jumps once and
       then stops, and holding it on the ground makes the engine retry the jump against the surface
       every tick, which on a slope catches the feet. A scroll wheel works because every notch is a
       clean press and release, so the module reproduces one.

       A server side clear used to remove the jump key whenever the player was airborne. That is the
       opposite of what is needed: on the landing tick IsOnGround is still false because the move
       has not happened yet, so the clear removed the jump that was about to fire and the player
       jumped one tick late. The owner confirmed the diagnosis by scrolling manually, which goes up
       slopes normally.

/* 40. Autojump clears the old buttons, and nothing simulates a key.

       Source jumps only on a 0 to 1 transition of IN_JUMP: CheckJumpButton returns false when the
       old buttons still carry it. That check is the entire mechanism, so autojump is one line,
       clearing that bit so a held key reads as a fresh press every tick. Source Speedrun Tools does
       the same in src/autojump.c, clearing mv->oldbuttons before calling the original
       CheckJumpButton on both the server and the client. Garry's Mod exposes the field as
       CMoveData:GetOldButtons and CMoveData:SetOldButtons.


/* 41. Standing up is instant while bhop is on, and the original speed is restored.

       Garry's Mod takes PLAYER.UnDuckSpeed to stand a player up, 0.3 seconds by default. For that
       time the player is neither ducked nor standing and the jump does not fire: the stand up
       finishes after the landing and the held jump is lost. Facepunch/garrysmod-issues#6208 reports
       the same thing, open and unfixed, and Counter-Strike: Source does not behave that way because
       its Duck() finishes an air unduck as soon as the standing hull has room and there is ground
       within a step.

/* 40. The movement core is the one the reference bunny hop server runs.

       Ported from 0058717895409492e3a2687ac2a237d48f03b24e.lua in the scraped server corpus. The
       jump is written rather than requested: on the second tick of ground contact with the key
       held, vel.z is set to ply:GetJumpPower() and the velocity pushed back. That bypasses
       CheckJumpButton, which is the point: no duck state can refuse it, so a player who is ducked
       or halfway through standing up still jumps the moment there is contact.

       Both duck speeds go to zero while airborne and come back to 0.4 and 0.2 after twelve ticks
       on the ground, so a bhopping player ducks and stands instantly while one standing around
       still ducks normally. Garry's Mod takes PLAYER.UnDuckSpeed, 0.3 by default, to stand a player
       up, and for that time they are neither ducked nor standing; Facepunch/garrysmod-issues#6208
       is the same defect reported upstream and still open.

/* 40. Autojump goes through the engine, and the duck speeds come from the server.

       Two mechanisms exist and they are not interchangeable, which cost a round to learn. Source
       Speedrun Tools clears IN_JUMP from the old buttons, so the engine fires its own jump on the
       landing tick with no delay. The reference server instead drops the live key in the air and
       writes vel.z = ply:GetJumpPower() on the third tick of ground contact, buying a two tick
       delay in exchange for bypassing the engine jump. That is affordable there because the server
       runs rngfix with rngfix_uphill 1, and the uphill fix carries the player across those ticks.

       This addon runs no slope fix, so the two ticks are exactly where the feet catch. Measured:
       the written-jump version brought the uphill stumble back and the old-buttons version does not
       have it.

       The duck speeds are taken from the server and are independent of which jump method is used:
       both zero while airborne, back to 0.4 and 0.2 after twelve ticks on the ground.

       So this check wants the old buttons and no written velocity, and fails if either the mechanism
       or the duck speeds change. */
{
  const s = (FILES.get("ulx/modules/sh/bhop.lua") || "").replace(/--\[\[[\s\S]*?\]\]/g, "").replace(/--[^\n]*/g, "");
  const problems = [];
  if (!/mv:SetOldButtons\(\s*bit\.band\(\s*mv:GetOldButtons\(\),\s*bit\.bnot\(\s*IN_JUMP/.test(s))
    problems.push("the old buttons are not cleared");
  if (/vel\.z\s*=\s*ply:GetJumpPower\(\)/.test(s)) problems.push("a written jump is back");
  if (/data:SetButtons\(/.test(s)) problems.push("the live buttons are being rewritten");
  if (!/ply:SetDuckSpeed\(\s*0\s*\)/.test(s)) problems.push("duck speed is not zeroed");
  if (!/ply:SetUnDuckSpeed\(\s*0\s*\)/.test(s)) problems.push("unduck speed is not zeroed");
  if (!/SetDuckSpeed\(\s*DUCK_SPEED_RESTORE\s*\)/.test(s)) problems.push("duck speed is never restored");
  if (!/SetUnDuckSpeed\(\s*UNDUCK_SPEED_RESTORE\s*\)/.test(s)) problems.push("unduck speed is never restored");
  if (!/DUCK_SPEED_RESTORE\s*=\s*0\.4/.test(s) || !/UNDUCK_SPEED_RESTORE\s*=\s*0\.2/.test(s))
    problems.push("the restored duck speeds changed");
  if (!/GROUND_TICKS_IDLE\s*=\s*12/.test(s)) problems.push("the idle tick count changed");
  check("autojump uses the engine, duck speeds come from the server", problems.length === 0, problems.join("; "));
}


/* 41. Every local function this module calls is defined in it.

       Added after a rewrite that renamed a helper and left the hook calling the old name. The file
       still parsed, the gate still passed, and the hook would have thrown on every SetupMove. The
       existing call check only knows the Garry's Mod API, so a call to a local of this file was
       invisible to it.

       Every lowercase identifier used as a call in this file, minus the ones defined in it, minus
       the engine and library names, has to be accounted for. Only this module is checked: it is the
       one that changes most and the one whose helpers are easiest to rename away. */
{
  const problems = [];
  for (const name of ["ulx/modules/sh/bhop.lua"]) {
    const s = FILES.get(name);
    if (!s) continue;
    const code = s.replace(/--\[\[[\s\S]*?\]\]/g, "").replace(/--[^\n]*/g, "");
    const defined = new Set();
    for (const m of code.matchAll(/local\s+function\s+([A-Za-z_]\w*)/g)) defined.add(m[1]);
    for (const m of code.matchAll(/local\s+([A-Za-z_]\w*)\s*=/g)) defined.add(m[1]);
    /* A bare declaration, local x, has no equals sign. isBhopOn is declared that way and is
       assigned inside each realm block, so requiring the equals sign missed it. */
    for (const m of code.matchAll(/local\s+([A-Za-z_]\w*)\s*(?:,|\n|$)/g)) defined.add(m[1]);
    /* Names bound by a hook or concommand body are parameters, and are in scope inside it. */
    for (const m of code.matchAll(/function\s*\(([^)]*)\)/g)) {
      for (const p of m[1].split(",")) { const t = p.trim(); if (/^[A-Za-z_]\w*$/.test(t)) defined.add(t); }
    }
    const known = new Set(["pcall", "tostring", "tonumber", "type", "ipairs", "pairs", "print", "Msg", "IsValid",
      "LocalPlayer", "FrameTime", "IsFirstTimePredicted", "Color", "Vector", "timer", "hook", "net", "concommand",
      "CreateConVar", "GetConVar", "GetConVarString", "RunConsoleCommand", "util", "bit", "math", "table", "string",
      "setmetatable", "unpack", "select", "error", "assert", "require", "AddCSLuaFile", "include", "collectgarbage",
      /* Keywords that look like calls to the pattern: function( appears in every anonymous body. */
      "function", "if", "for", "while", "return", "not", "and", "or", "then", "do", "end", "local"]);
    const missing = [];
    for (const m of code.matchAll(/(?<![\w.:])([a-z_]\w*)\s*\(/g)) {
      const fn = m[1];
      if (defined.has(fn) || known.has(fn)) continue;
      if (!missing.includes(fn)) missing.push(fn);
    }
    if (missing.length) problems.push(name + " calls undefined: " + missing.join(", "));
  }
  check("the bhop module calls only what it defines", problems.length === 0, problems.join("; "));
}
/* Report. */
const failed = results.filter((r) => !r.ok);
console.log("addon audit, " + FILES.size + " files");
console.log("-".repeat(70));
for (const r of results) {
  console.log("  [" + (r.ok ? "OK  " : "FAIL") + "] " + r.name);
  /* A counted check prints its number either way, so the figure comes from here rather than
     from a separate script. Three times a hand count disagreed with this gate because the
     script stripped only line comments; the gate strips --[[ ]] blocks too. */
  if (!r.ok || r.name === "no new dictionary key is added without a caller" || r.name === "no new user visible Chinese literal" ||
      r.name === "no new player facing Chinese literal") {
    console.log("         " + r.detail);
  }
}
console.log("-".repeat(70));
console.log("  passed " + (results.length - failed.length) + " / " + results.length);
process.exit(failed.length ? 1 : 0);
