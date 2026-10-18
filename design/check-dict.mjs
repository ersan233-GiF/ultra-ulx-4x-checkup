/**
 * Dictionary integrity gate.
 *
 * A syntax error anywhere in a language file makes the whole chunk fail to compile, and the
 * language then loads with zero entries: every string in the interface falls back to its key
 * name. GMod reports nothing, because RunString returns false rather than raising, so a pcall
 * around include sees success. That happened with a double quote nested inside a double quoted
 * Russian string, and it was invisible to every other gate.
 *
 * Run: node design/check-dict.mjs [language directory]
 */
import fs from "node:fs";
import path from "node:path";

const DEFAULT = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod\\ultra ulx 开发调试目录\\lua\\ulx\\language";
const dir = process.argv[2] || DEFAULT;
if (!fs.existsSync(dir)) { console.log("[FATAL] not found: " + dir); process.exit(9); }

let pass = 0;
const fail = [];
const ok = (n) => { pass++; console.log("  ok   " + n); };
const bad = (n, d) => { fail.push(n); console.log("  FAIL " + n + (d ? "  " + d : "")); };

/* A line is an assignment when it matches T["key"] = "value" or the single quoted form. */
/* A value is a double quoted string, a single quoted string, or a one line table of strings.
   Reading the key only is enough for the set comparison, so the value pattern stays loose. */
const KEY = /^\s*T\["([^"]+)"\]\s*=\s*(.+)$/;
const VALUE_OK = /^(?:"(?:[^"\\]|\\.)*"|\x27(?:[^\x27\\]|\\.)*\x27|\{.*\})$/;

/* Only the files L.names lists are dictionaries. The directory also holds collisions.lua,
   which is a generated set of strings that must stay ambiguous, not a language. Checking it
   as one reports 1564 missing keys. */
const LANGS = new Set(["zh-cn","en","lzh","ru","zh-cn","zh-tw","schinese","tchinese","ru","russian","en","english"]);
const isDict = (f) => f.endsWith(".lua") && LANGS.has(f.replace(/\.lua$/, ""));
for (const f of fs.readdirSync(dir).sort()) {
  if (!isDict(f)) continue;
  const lines = fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/);
  const broken = [];
  let entries = 0;
  lines.forEach((line, i) => {
    const t = line.trim();
    if (!t.startsWith("T[\"")) return;
    const m = line.match(KEY);
    if (m && VALUE_OK.test(m[2].trim())) { entries++; return; }
    broken.push((i + 1) + ": " + t.slice(0, 88));
  });
  if (broken.length) {
    bad(f, broken.length + " malformed line(s)");
    broken.slice(0, 8).forEach((b) => console.log("        " + b));
  } else {
    ok(f + "  " + entries + " entries");
  }
}

/* Every dictionary must define the same key set. */
const sets = {};
for (const f of fs.readdirSync(dir).sort()) {
  if (!isDict(f)) continue;
  const keys = new Set();
  for (const line of fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/)) {
    const m = line.match(KEY);
    if (m) keys.add(m[1]);
  }
  sets[f] = keys;
}
const names = Object.keys(sets);
const union = new Set();
for (const n of names) for (const k of sets[n]) union.add(k);
let mismatch = 0;
for (const n of names) {
  const missing = [...union].filter((k) => !sets[n].has(k));
  if (missing.length) { mismatch += missing.length; bad(n + " is missing " + missing.length + " key(s)", missing.slice(0, 6).join(", ")); }
}
if (!mismatch) ok("all " + names.length + " dictionaries define the same " + union.size + " keys");

console.log("");
console.log(pass + " passed, " + fail.length + " failed");
process.exit(fail.length ? 1 : 0);