import fs from 'node:fs';
import path from 'node:path';
const base = "D:\\程序\\harness远程\\ultra-ulx-4x-体检\\design-skills";
const h = { 'User-Agent': 'dsh' };

const REPOS = [
  { repo: 'iart-ai/web-animation-skills', out: 'web-animation-skills', match: /^skills\/.+\.md$/ },
  { repo: 'fengshao1227/ccg-workflow', out: 'ccg-workflow', match: /frontend-design\/.+\.md$/ },
];

for (const r of REPOS) {
  const info = await (await fetch('https://api.github.com/repos/' + r.repo, { headers: h })).json();
  const tree = await (await fetch('https://api.github.com/repos/' + r.repo + '/git/trees/' + info.default_branch + '?recursive=1', { headers: h })).json();
  const files = tree.tree.filter(x => x.type === 'blob' && r.match.test(x.path));
  console.log(r.repo + ': ' + files.length + ' markdown files');
  let ok = 0, fail = 0;
  const queue = files.slice();
  async function worker() {
    while (queue.length) {
      const f = queue.shift();
      const dst = path.join(base, r.out, f.path.split('/').join(path.sep));
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      let done = false;
      for (const b of ['https://cdn.jsdelivr.net/gh/' + r.repo + '@' + info.default_branch + '/', 'https://raw.githubusercontent.com/' + r.repo + '/' + info.default_branch + '/']) {
        if (done) break;
        try { const res = await fetch(b + f.path); if (!res.ok) continue; fs.writeFileSync(dst, Buffer.from(await res.arrayBuffer())); done = true; ok++; } catch (e) { }
      }
      if (!done) { fail++; console.log('  FAIL ' + f.path); }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log('  ok ' + ok + '  fail ' + fail);
}

/* Report everything now on disk. */
const walk = (d, pre = '') => {
  let n = 0, bytes = 0;
  for (const e of fs.readdirSync(d)) {
    const p = path.join(d, e);
    if (fs.statSync(p).isDirectory()) { const s = walk(p, pre + e + '/'); n += s.n; bytes += s.bytes; }
    else { n++; bytes += fs.statSync(p).size; }
  }
  if (pre) console.log('  ' + pre.padEnd(46) + String(n).padStart(4) + ' files  ' + Math.round(bytes / 1024) + ' KB');
  return { n, bytes };
};
console.log('=== design-skills on disk ===');
walk(base);