/**
 * gen-numeric-inventory.mjs -- every number in this addon, in one table.
 *
 *   node gen-numeric-inventory.mjs <addon lua dir> [reference ulx dir]
 *
 * Writes 数值清单.md. The point is that it is generated rather than typed: a hand written table
 * drifts away from the code the moment anyone edits a default, and then the table is worse than
 * nothing because it is believed.
 *
 * Provenance comes from comparing against the reference trees, not from memory:
 *   ulx.convar with the same name in ULX v3.81  -> the reference value decides agree or differ
 *   CreateConVar with no reference              -> this branch own, engine default not verifiable here
 */
import fs from "node:fs";
import path from "node:path";

/* Engine cvar defaults, from the frozen surface file beside this script. They come from Valve
   own movevars_shared.cpp, which is the primary source rather than a wiki summary. */
const surfaceFile = path.join(path.dirname(process.argv[1]), "gmod-api-surface.json");
const engineDefaults = fs.existsSync(surfaceFile)
  ? (JSON.parse(fs.readFileSync(surfaceFile, "utf8")).engineCvarDefaults || {})
  : {};

const LUA = process.argv[2];
const REF = process.argv[3];
if (!LUA) { console.log("usage: gen-numeric-inventory.mjs <addon lua dir> [reference ulx dir]"); process.exit(1); }

/* Reference defaults, for provenance. */
const refVals = new Map();
const scanRef = (root) => {
  if (!root || !fs.existsSync(root)) return;
  for (const e of fs.readdirSync(root)) {
    const q = path.join(root, e);
    if (fs.statSync(q).isDirectory()) { scanRef(q); continue; }
    if (!e.endsWith(".lua")) continue;
    for (const m of fs.readFileSync(q, "utf8").matchAll(/ulx\.convar\(\s*"([^"]+)"\s*,\s*"([^"]*)"/g)) refVals.set("ulx_" + m[1].toLowerCase(), m[2]);
  }
};
scanRef(REF);

const files = [];
const walk = (d, pre = "") => {
  for (const e of fs.readdirSync(d)) {
    const q = path.join(d, e);
    if (fs.statSync(q).isDirectory()) { walk(q, pre + e + "/"); continue; }
    if (!e.endsWith(".lua") || pre.startsWith("ulx/language/")) continue;
    files.push(pre + e);
  }
};
walk(LUA);

const rows = [];
for (const f of files) {
  const whole = fs.readFileSync(path.join(LUA, f.replace(/\//g, path.sep)), "utf8");
  /* A declaration that spans lines cannot be seen by the line loop below. The users data type
     is written across five lines, which is why it was missing from the chunk section. */
  for (const mm of whole.matchAll(/addDataType\(\s*"([^"]+)"[\s\S]{0,400}?,\s*(\d+)\s*,\s*(-?\d+)\s*\)/g)) {
    const before2 = whole.slice(0, mm.index).split("\n").length;
    rows.push(["chunk", "`" + f + ":" + before2 + "`", "`" + mm[1] + "`", "chunk " + mm[2] + ", priority " + mm[3], "registered here", "see the audit, section fourteen"]);
  }
  const lines = fs.readFileSync(path.join(LUA, f.replace(/\//g, path.sep)), "utf8").split("\n");
  lines.forEach((l, i) => {
    const t = l.replace(/--.*$/, "");
    const where = "`" + f + ":" + (i + 1) + "`";
    let m;
    if ((m = t.match(/CreateConVar\(\s*"([^"]+)"\s*,\s*"([^"]*)"/))) {
      const ref = refVals.get(m[1].toLowerCase());
      rows.push(["cvar", where, "`" + m[1] + "`", "`" + m[2] + "`",
        ref !== undefined ? "reference has it, value " + ref : "this branch own",
        ref !== undefined ? (ref === m[2] ? "agrees" : "differs from the reference") : (function () {
          /* A bhop cvar drives an engine cvar of the same tail, so the default is known. */
          const tail = m[1].replace(/^ulx_bhop_/, "sv_");
          const eng = engineDefaults[tail];
          if (!eng) return "engine default not known for " + tail;
          return m[2] === eng ? "matches the engine default " + eng : "engine default is " + eng + ", this sets " + m[2];
        })()]);
      return;
    }
    if ((m = t.match(/ulx\.convar\(\s*"([^"]+)"\s*,\s*"([^"]*)"/))) {
      const full = "ulx_" + m[1].toLowerCase();
      const ref = refVals.get(full);
      rows.push(["cvar", where, "`" + full + "`", "`" + m[2] + "`",
        ref !== undefined ? "reference default " + ref : "no reference entry",
        ref === undefined ? "source unknown" : (ref === m[2] ? "agrees" : "differs, recorded")]);
      return;
    }
    /* Named constants: `NAME = number` possibly with a trailing comment or a table prefix. */
    /* Both bare and prefixed: C.SEQ, E.CHUNK, ULib.VERSION, ulx.ID_HELP. The first attempt
       required the name to start the line, which missed every prefixed one. */
    if ((m = t.match(/^\s*(?:local\s+)?([A-Za-z_][\w.]*)\s*=\s*(-?[\d.]+)\s*[,;]?\s*$/)) && /(^|\.)[A-Z]/.test(m[1])) {
      rows.push(["constant", where, "`" + m[1] + "`", m[2], "defined in this file", "see the audit, section eight"]);
      return;
    }
    if ((m = t.match(/math\.Clamp\(([^,]+),\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/))) {
      rows.push(["clamp", where, "`" + m[1].trim() + "`", m[2] + " .. " + m[3], "the declaration beside it", "see the audit, section twelve"]);
    }
    /* An interval, a bit width, a time factor or a distance are all numbers the objective names. */
    /* The interval can be a literal or an expression such as math.max(1, cfg.flush_sec). Both are
       numbers worth listing; the first attempt only took literals and lost eight timers. */
    if ((m = t.match(/timer\.(?:Create|Simple)\(\s*(?:"([^"]+)"\s*,\s*)?([^,]+),/))) {
      const nm = m[1] || "(anonymous)";
      rows.push(["interval", where, "`timer " + nm + "`", m[2].trim().slice(0, 40), "set where it is scheduled", "see the audit, section three"]);
      return;
    }
    if ((m = t.match(/net\.Write(?:UInt|Int)\(([^,]+),\s*(\d+)\s*\)/))) {
      rows.push(["bit width", where, "`" + m[1].trim() + "`", m[2] + " bits, max " + (Math.pow(2, +m[2]) - 1), "chosen here", "see the audit, section five"]);
      return;
    }
    if ((m = t.match(/([\w.()\[\]]+)\s*([*/])\s*(86400|31536000|2592000|604800|3600|60)\b/))) {
      rows.push(["time factor", where, "`" + m[1].slice(0, 28) + " " + m[2] + " " + m[3] + "`", m[3], "the unit it converts", "see the audit, section five"]);
      return;
    }
    if ((m = t.match(/(?:DistToSqr|Distance)\([^)]*\)\s*[<>]=?\s*([\d.]+)/))) {
      rows.push(["distance", where, "`" + m[0].slice(0, 40) + "`", m[1], "chosen here", "source unknown"]);
    }
  });
}

const kind = (k) => rows.filter((r) => r[0] === k);
/* Section slicing for the summary below: between markers, not to end of file. */
const out = [];
out.push("# 数值清单", "");
out.push("**这张表是生成的，不是手写的。** `node design/gen-numeric-inventory.mjs <lua dir> <reference dir>`",
         "重新生成。手写的表会在任何人改一个默认值之后开始撒谎，而它还会被相信。", "");
out.push("出处一栏来自与参照树的**比对**，不来自记忆。", "");
out.push("---", "");
out.push("## 一、cvar 默认值（" + kind("cvar").length + " 个）", "");
out.push("| 位置 | 名称 | 当前值 | 出处 | 判定 |", "|---|---|---|---|---|");
for (const r of kind("cvar")) out.push("| " + r[1] + " | " + r[2] + " | " + r[3] + " | " + r[4] + " | " + r[5] + " |");
out.push("");
out.push("## 二、具名常量（" + kind("constant").length + " 个）", "");
out.push("| 位置 | 名称 | 值 |", "|---|---|---|");
for (const r of kind("constant")) out.push("| " + r[1] + " | " + r[2] + " | " + r[3] + " |");
out.push("");
out.push("## 三、区间钳制（" + kind("clamp").length + " 处）", "");
out.push("| 位置 | 表达式 | 区间 |", "|---|---|---|");
for (const r of kind("clamp")) out.push("| " + r[1] + " | " + r[2] + " | " + r[3] + " |");
out.push("");

const sec = (label, k) => {
  const list = kind(k);
  if (!list.length) return;
  out.push("## " + label + "（" + list.length + " 处）", "");
  out.push("| 位置 | 表达式 | 值 | 出处 |", "|---|---|---|---|");
  for (const r of list) out.push("| " + r[1] + " | " + r[2] + " | " + r[3] + " | " + r[4] + " |");
  out.push("");
};
sec("四、定时器间隔", "interval");
sec("五、网络位宽", "bit width");
sec("六、数据分块", "chunk");
sec("七、时间换算", "time factor");
sec("八、距离阈值", "distance");

fs.writeFileSync(path.join(path.dirname(process.argv[1]), "..", "数值清单.md"), out.join("\n") + "\n", "utf8");
console.log("cvar " + kind("cvar").length + ", constant " + kind("constant").length + ", clamp " + kind("clamp").length);
