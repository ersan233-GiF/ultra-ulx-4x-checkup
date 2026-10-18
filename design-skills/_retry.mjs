import fs from 'node:fs';
import path from 'node:path';
const dm = "D:\\程序\\harness远程\\ultra-ulx-4x-体检\\design-skills\\design-md";
const h = { 'User-Agent': 'dsh' };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const missing = fs.readdirSync(dm).filter(d => fs.statSync(path.join(dm, d)).isDirectory() && !fs.existsSync(path.join(dm, d, 'DESIGN.md')));
console.log('retrying ' + missing.length);
for (const brand of missing) {
  const dst = path.join(dm, brand, 'DESIGN.md');
  let done = false;
  /* Longer waits and three hosts; these are the ones that kept timing out. */
  for (const url of [
    'https://cdn.jsdelivr.net/gh/VoltAgent/awesome-design-md@main/design-md/' + brand + '/DESIGN.md',
    'https://raw.githack.com/VoltAgent/awesome-design-md/main/design-md/' + brand + '/DESIGN.md',
    'https://raw.githubusercontent.com/VoltAgent/awesome-design-md/main/design-md/' + brand + '/DESIGN.md',
  ]) {
    if (done) break;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const r = await fetch(url);
        if (!r.ok) { await sleep(2000); continue; }
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 500) { await sleep(2000); continue; }
        fs.writeFileSync(dst, buf);
        done = true;
        console.log('  ok   ' + brand + '  ' + buf.length + 'B');
      } catch (e) { await sleep(2000); }
    }
  }
  if (!done) console.log('  FAIL ' + brand);
  await sleep(800);
}
const have = fs.readdirSync(dm).filter(d => fs.existsSync(path.join(dm, d, 'DESIGN.md'))).length;
console.log('FINAL: ' + have + ' of ' + fs.readdirSync(dm).filter(d => fs.statSync(path.join(dm, d)).isDirectory()).length);