import fs from 'node:fs';
import path from 'node:path';
const base = "D:\\程序\\harness远程\\ultra-ulx-4x-体检\\design-skills";
const h = { 'User-Agent': 'dsh' };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function grab(repo, prefix, outDir, match, delay) {
  const info = await (await fetch('https://api.github.com/repos/' + repo, { headers: h })).json();
  const tree = await (await fetch('https://api.github.com/repos/' + repo + '/git/trees/' + info.default_branch + '?recursive=1', { headers: h })).json();
  const files = tree.tree.filter(x => x.type === 'blob' && match.test(x.path));
  console.log(repo + ': ' + files.length + ' files');
  let ok = 0, skip = 0, fail = 0;
  for (const f of files) {
    const rel = f.path.slice(prefix.length);
    const dst = path.join(base, outDir, rel.split('/').join(path.sep));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (fs.existsSync(dst) && fs.statSync(dst).size > 0) { skip++; continue; }
    let done = false;
    /* jsDelivr first; it caches and tolerates far more than raw.githubusercontent. */
    for (const b of ['https://cdn.jsdelivr.net/gh/' + repo + '@' + info.default_branch + '/', 'https://raw.githubusercontent.com/' + repo + '/' + info.default_branch + '/']) {
      if (done) break;
      try {
        const res = await fetch(b + f.path);
        if (!res.ok) continue;
        fs.writeFileSync(dst, Buffer.from(await res.arrayBuffer()));
        done = true; ok++;
      } catch (e) { }
      await sleep(delay);
    }
    if (!done) { fail++; console.log('  FAIL ' + f.path); }
    await sleep(delay);
  }
  console.log('  ok ' + ok + '  skipped ' + skip + '  failed ' + fail);
}

await grab('VoltAgent/awesome-design-md', 'design-md/', 'design-md', /^design-md\/.+\/DESIGN\.md$/, 120);
await grab('iart-ai/web-animation-skills', 'skills/', 'web-animation-skills', /^skills\/.+\.md$/, 150);

const count = (d) => { let n = 0; const w = (p) => { for (const e of fs.readdirSync(p)) { const q = path.join(p, e); if (fs.statSync(q).isDirectory()) w(q); else n++; } }; if (fs.existsSync(d)) w(d); return n; };
console.log('FINAL design-md: ' + count(path.join(base, 'design-md')) + ' files');
console.log('FINAL web-animation-skills: ' + count(path.join(base, 'web-animation-skills')) + ' files');