/**
 * backup.mjs -- copy files before a structural edit.
 *
 *   node design/backup.mjs <file ...>     copy the named files
 *   node design/backup.mjs --tree         snapshot the whole design tree
 *
 * design/ is outside the git repository. On 2026-10-11 a careless line range splice cut
 * check.mjs from 572 lines to 258, and no copy existed: not in git, not in a shadow copy,
 * not in the recycle bin. The file had to be rebuilt by hand. Run this first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const KEEP = path.join(DIR, ".backup");

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

const args = process.argv.slice(2);
if (args.length === 0) { console.error("usage: node design/backup.mjs <file ...> | --tree"); process.exit(2); }

const dest = path.join(KEEP, stamp());
fs.mkdirSync(dest, { recursive: true });
let n = 0, bytes = 0;

const copyOne = (src, rel) => {
  const out = path.join(dest, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(src, out);
  n++; bytes += fs.statSync(src).size;
};

if (args[0] === "--tree") {
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir)) {
      if (/^(\.backup|edge-|edge-profile|shots|snapshots|node_modules|_review)/.test(e)) continue;
      const s = path.join(dir, e), r = path.join(rel, e);
      const st = fs.statSync(s);
      if (st.isDirectory()) walk(s, r);
      else if (/\.(mjs|js|css|html|json|md|txt)$/.test(e) && st.size < 3000000) copyOne(s, r);
    }
  };
  walk(DIR, "");
} else {
  for (const a of args) {
    const s = path.resolve(a);
    if (!fs.existsSync(s)) { console.error("missing: " + s); process.exit(1); }
    /* path.relative returns an absolute path when the drives differ, and ":" is illegal
       in a Windows file name, so mkdirSync threw and the run died before writing anything.
       Map the drive to a folder name instead. */
    const rel = path.relative(DIR, s);
    const safe = path.isAbsolute(rel) ? rel.replace(":", "") : rel;
    copyOne(s, safe);
  }
}

console.log("backup " + n + " file(s), " + (bytes / 1024).toFixed(1) + " KB -> " + dest);
/* Keep the ten most recent snapshots. */
const snaps = fs.readdirSync(KEEP).filter(f => fs.statSync(path.join(KEEP, f)).isDirectory()).sort();
while (snaps.length > 10) { const old = snaps.shift(); fs.rmSync(path.join(KEEP, old), { recursive: true, force: true }); console.log("pruned " + old); }
