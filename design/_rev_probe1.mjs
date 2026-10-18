
import fs from 'node:fs';
const ROOT = 'D:/程序/harness远程/ultra-ulx-4x-体检/design';
const c = JSON.parse(fs.readFileSync(ROOT + '/stats-cache.json', 'utf8'));
console.log('CACHE TOP KEYS:');
for (const k of Object.keys(c)) {
  const d = c[k].data || {};
  const shape = Object.keys(d).map(kk => kk + '=' + (Array.isArray(d[kk]) ? 'arr(' + d[kk].length + ')' : typeof d[kk])).join(',');
  console.log('  ' + JSON.stringify(k) + '  at=' + new Date(c[k].at).toISOString() + '  ' + shape);
}
const tl = c['timeline'];
if (tl) { console.log('FIRST EVENT:', JSON.stringify((tl.data.events||[])[0])); console.log('EVENT COUNT:', (tl.data.events||[]).length); const evs={}; (tl.data.events||[]).forEach(e=>evs[e.evt]=(evs[e.evt]||0)+1); console.log('EVT HISTOGRAM:', JSON.stringify(evs)); }
const cv = c['curve'];
if (cv) { console.log('CURVE POINTS:', JSON.stringify(cv.data.points)); }
const pl = c['player'];
if (pl) { console.log('PLAYER KEYS:', Object.keys(pl.data).join(',')); console.log('recentSessions:', JSON.stringify(pl.data.recentSessions)); console.log('recentEvents n=', (pl.data.recentEvents||[]).length); }
