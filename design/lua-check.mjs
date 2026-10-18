/**
 * lua-check.mjs -- minimal Lua balance and reserved-word check.
 *
 *   node design/lua-check.mjs <file or directory ...>
 *
 * Needed because this machine has no lua or luac, and the game is not always running.
 * A regex based stripper is wrong here: a quote inside a string desynchronizes it and
 * every later line reports a false positive. This walks the source as a state machine.
 *
 * It does two things, correctly:
 *   1. strip comments and strings, including long brackets
 *   2. count block openers against end
 *
 * It is not a parser. A pass does not prove the syntax is valid, but a failure
 * always means something is wrong.
 */
import fs from 'node:fs';
import path from 'node:path';

/** Strip comments and strings, keeping newlines so line numbers stay valid. */
function strip(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  let line = 1;
  const marks = [];
  let longLevel = -1;   // nesting level while inside a long bracket
  while (i < n) {
    const c = src[i];
    if (c === "\n") { line++; out += "\n"; i++; continue; }
    if (longLevel >= 0) {
      if (c === "]" && src.startsWith("]".repeat(1) + "=".repeat(longLevel) + "]", i)) {
        i += longLevel + 2; longLevel = -1; out += " "; continue;
      }
      i++; out += " "; continue;
    }
    // comment
    if (c === "-" && src[i + 1] === "-") {
      const m = /^--\[(=*)\[/.exec(src.slice(i));
      if (m) { longLevel = m[1].length; i += m[0].length; continue; }
      while (i < n && src[i] !== "\n") { i++; out += " "; }
      continue;
    }
    // long string
    const lm = /^\[(=*)\[/.exec(src.slice(i));
    if (lm) { longLevel = lm[1].length; i += lm[0].length; continue; }
    // short string
    if (c === '"' || c === "'") {
      const q = c; i++;
      while (i < n && src[i] !== q) {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === "\n") { line++; out += "\n"; }
        i++;
      }
      i++; out += " "; continue;
    }
    out += c; i++;
  }
  return out;
}

/* Count only function, if and do.
   for and while share one end with their own do, so counting them as openers
   reports a false failure for every loop.
   The first version counted for and while too and flagged stock ULX files. */
/* Lua reserved words cannot be used as field names.
   opts.until is a syntax error because until closes repeat, and a balance check
   cannot see it. The game console is what surfaced this:
   stats_export.lua:104: "<name> expected near until". */
// goto is absent on purpose: GMod runs Lua 5.1 / LuaJIT, where goto is not a keyword.
const RESERVED = ["and","break","do","else","elseif","end","false","for","function",
  "if","in","local","nil","not","or","repeat","return","then","true","until","while"];
/* Scan the raw line, never the stripped text:
   stripping `.. "AP" or ""` leaves `..   or`, and the second dot of the concat
   operator then looks like a field access, which flagged stock community.lua:603.
   The lookarounds require a single dot, not the concat operator. */
const BAD_FIELD = new RegExp("(?<!\\.)\\.(?!\\.)\\s*(" + RESERVED.join("|") + ")\\b", "g");
const BAD_KEY   = new RegExp("\\b(" + RESERVED.join("|") + ")\\s*=", "g");

const OPEN = /\b(function|if|do)\b/g;
const CLOSE = /\bend\b/g;

function checkFile(f) {
  const src = fs.readFileSync(f, "utf8");
  const st = strip(src);
  const opens = (st.match(OPEN) || []).length;
  const closes = (st.match(CLOSE) || []).length;
  // Parentheses and braces must balance too.
  let d = 0; const bad = [];
  const lines = st.split("\n");
  lines.forEach((l, idx) => {
    for (const ch of l) { if (ch === "(" || ch === "{") d++; else if (ch === ")" || ch === "}") d--; }
    if (d < 0) bad.push(idx + 1);
  });
  // Reserved words used as field names or table keys.
  const badField = [];
  src.split(/\r?\n/).forEach((ln, idx) => {
    const t = ln.trim();
    if (t.startsWith("--")) return;   // comment line
    let m;
    BAD_FIELD.lastIndex = 0;
    while ((m = BAD_FIELD.exec(ln))) badField.push("line " + (idx + 1) + ": reserved word as field name ." + m[1]);
    BAD_KEY.lastIndex = 0;
    while ((m = BAD_KEY.exec(ln))) {
      // Skip statement-level assignments; only table keys count.
      if (!/^\s*(for|local|if|while|return)\b/.test(ln)) badField.push("line " + (idx + 1) + ": reserved word as table key " + m[1] + " =");
    }
  });
  const ok = (opens === closes) && (d === 0) && bad.length === 0 && badField.length === 0;
  return { ok, opens, closes, paren: d, badLine: bad[0] || 0, badField };
}

const targets = process.argv.slice(2);
if (targets.length === 0) { console.error("usage: node design/lua-check.mjs <file or directory ...>"); process.exit(2); }
const files = [];
for (const t of targets) {
  const st = fs.statSync(t);
  if (st.isDirectory()) {
    const walk = (dir) => { for (const e of fs.readdirSync(dir)) { const p = path.join(dir, e);
      if (fs.statSync(p).isDirectory()) walk(p); else if (e.endsWith(".lua")) files.push(p); } };
    walk(t);
  } else files.push(t);
}
let fail = 0;
for (const f of files) {
  const r = checkFile(f);
  if (!r.ok) { fail++; console.log("  [!!]  " + path.basename(f) + "  open=" + r.opens + " end=" + r.closes + " paren=" + r.paren + (r.badLine ? " closed early at line " + r.badLine : "")); (r.badField || []).slice(0, 5).forEach((x) => console.log("        " + x)); }
}
console.log("");
console.log("checked " + files.length + " lua file(s), unbalanced " + fail);
process.exit(fail === 0 ? 0 : 1);
