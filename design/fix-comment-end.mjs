/**
 * fix-comment-end.mjs -- remove a comment terminator that landed one line too early.
 *
 *   node design/fix-comment-end.mjs <file ...>
 *
 * Rewriting a block comment repeatedly produced the same defect: the replacement text ends
 * with a terminator while the original continued for one more line, so the following rules,
 * markup or code silently became comment text. It has happened six times in this project.
 * This repairs it, and check.mjs now counts markers so it cannot pass unnoticed.
 */
import fs from 'node:fs';

const CLOSE = String.fromCharCode(42) + String.fromCharCode(47);
const OPEN = String.fromCharCode(47) + String.fromCharCode(42);

let total = 0;
for (const file of process.argv.slice(2)) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const fixed = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const cur = lines[i].trimEnd();
    const nxt = lines[i + 1].trim();
    /* The line closes a comment, but the next line continues the same block. */
    if (cur.endsWith(CLOSE) && !cur.startsWith(CLOSE) &&
        (nxt.startsWith(CLOSE) || (nxt.startsWith("*") && nxt.endsWith(CLOSE)) || nxt === CLOSE)) {
      /* Two repairs are possible. If the next line is a continuation that also closes the
         comment, drop it and keep the terminator here. Otherwise move the terminator down. */
      if (nxt.startsWith("*") && nxt.endsWith(CLOSE)) {
        lines.splice(i + 1, 1);
      } else {
        lines[i] = cur.slice(0, -CLOSE.length).trimEnd();
      }
      fixed.push(i + 1);
    }
  }
  if (fixed.length) { fs.writeFileSync(file, lines.join("\n"), "utf8"); total += fixed.length; }
  console.log(file.split(/[\\/]/).pop() + ": " + (fixed.length ? "fixed line(s) " + fixed.join(", ") : "clean"));
}
process.exit(total > 0 ? 0 : 0);
