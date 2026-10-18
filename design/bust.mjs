// bust.mjs -- append ?v=<mtime> to every js/css reference in app/index.html.
// A browser caches scripts over file://. Editing a file without changing the page
// leaves a half-stale mix (new inject.js, old config.js), which throws and blanks the UI.
//
// The previous version matched only references without a query string, so a reference it
// had already stamped was never updated again. Stamps sat three months stale while the
// summary counted existing stamps rather than rewritten ones and read as success.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const targets = process.argv.slice(2);
const files = targets.length ? targets : ["app/index.html"];

for (const rel of files) {
  const file = path.join(DIR, rel);
  if (!fs.existsSync(file)) { console.log("skip (missing): " + rel); continue; }
  let html = fs.readFileSync(file, "utf8");
  const base = path.dirname(file);
  let rewritten = 0, missing = 0;

  /* Optional existing query string, so an already stamped reference is rewritten too. */
  html = html.replace(/(src|href)="((?!https?:|data:|#)[^"?]+?\.(?:js|css))(?:\?v=\d+)?"/g, (m, attr, url) => {
    const f = path.join(base, url);
    let v = Date.now();
    try { v = Math.floor(fs.statSync(f).mtimeMs); } catch (e) { missing++; }
    rewritten++;
    return attr + '="' + url + "?v=" + v + '"';
  });
  fs.writeFileSync(file, html, "utf8");
  console.log(rel + " -> " + rewritten + " reference(s) stamped" + (missing ? ", " + missing + " target(s) missing" : ""));
}
