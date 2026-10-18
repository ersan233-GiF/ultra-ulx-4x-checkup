import fs from 'node:fs';
import path from 'node:path';
const out = String.raw`D:\程序\harness远程\ultra-ulx-4x-体检\design-skills\design-md`;
const h = { 'User-Agent': 'dsh' };
const tree = await (await fetch('https://api.github.com/repos/VoltAgent/awesome-design-md/git/trees/main?recursive=1', { headers: h })).json();
const md = tree.tree.filter(x => /^design-md\/.+\/DESIGN\.md$/.test(x.path));
console.log('total ' + md.length);
let ok = 0, skip = 0, fail = 0;
/* Eight at a time; the host allows it and one at a time was the whole problem. */
const queue = md.slice();
async function worker() {
  while (queue.length) {
    const f = queue.shift();
    const brand = f.path.split('/')[1];
    const dir = path.join(out, brand);
    fs.mkdirSync(dir, { recursive: true });
    const dst = path.join(dir, 'DESIGN.md');
    if (fs.existsSync(dst) && fs.statSync(dst).size === f.size) { skip++; continue; }
    let done = false;
    for (const base of ['https://cdn.jsdelivr.net/gh/VoltAgent/awesome-design-md@main/', 'https://raw.githubusercontent.com/VoltAgent/awesome-design-md/main/']) {
      if (done) break;
      try {
        const r = await fetch(base + f.path);
        if (!r.ok) continue;
        fs.writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
        done = true; ok++;
      } catch (e) { }
    }
    if (!done) { fail++; console.log('FAIL ' + brand); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
let have = 0, bytes = 0;
for (const d of fs.readdirSync(out)) { const p = path.join(out, d, 'DESIGN.md'); if (fs.existsSync(p)) { have++; bytes += fs.statSync(p).size; } }
console.log('downloaded ' + ok + '  skipped ' + skip + '  failed ' + fail);
console.log('on disk: ' + have + ' files, ' + Math.round(bytes / 1024) + ' KB');