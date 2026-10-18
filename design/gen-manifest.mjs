/**
 * gen-manifest.mjs -- a hash for every document and tool, because this project has no git.
 *
 *   node gen-manifest.mjs   prints the same block that is in 清单.txt
 *
 * Diff the two to see what changed since the manifest was written. The two generated documents,
 * 数值清单.md and 来源对照表.md, change whenever the code does, so their hashes are expected to
 * move; re-run their generators rather than treating it as drift.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const PROJ = path.join(path.dirname(process.argv[1]), "..");
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex").slice(0, 12);
const SKIP = new Set([".cdp-profile", "_download", "glua-api-snippets", ".backup"]);
const out = [];
for (const e of fs.readdirSync(PROJ)) {
  const q = path.join(PROJ, e);
  if (fs.statSync(q).isFile() && (e.endsWith(".md") || e.endsWith(".json")))
    out.push(e.padEnd(38) + String(fs.statSync(q).size).padStart(8) + "  " + sha(q));
}
for (const d of ["design", "reference/sdk"]) {
  const root = path.join(PROJ, d);
  if (!fs.existsSync(root)) continue;
  const walk = (dd, pre) => {
    for (const x of fs.readdirSync(dd)) {
      const q = path.join(dd, x);
      const s = fs.statSync(q);
      if (s.isDirectory()) { if (!SKIP.has(x)) walk(q, pre + x + "/"); continue; }
      if (!/\.(md|mjs|json|lua|cpp)$/.test(x)) continue;
      out.push((d + "/" + pre + x).padEnd(52) + String(s.size).padStart(8) + "  " + sha(q));
    }
  };
  walk(root, "");
}
console.log(out.join("\n"));
