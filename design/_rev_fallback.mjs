
const sleep = ms => new Promise(r=>setTimeout(r,ms));
await sleep(1200);
async function g(port, qs) {
  const r = await fetch('http://127.0.0.1:'+port+'/__stats?'+qs, {cache:'no-store'});
  const t = await r.text();
  let n = '';
  try { const j = JSON.parse(t); n = j.events ? 'events='+j.events.length : (j.err ? 'ERR:'+j.err : JSON.stringify(j).slice(0,60)); } catch(e) { n = 'nonjson'; }
  return n;
}
console.log('=== 18879 (fresh cache, only new-style key) ===');
console.log('kind=timeline                ', await g(18879,'kind=timeline'));
console.log('kind=timeline&evt=kill       ', await g(18879,'kind=timeline&evt=kill'));
console.log('kind=timeline&map=gm_flatgrass', await g(18879,'kind=timeline&map=gm_flatgrass'));
console.log('=== 18878 (real cache, has legacy plain key) ===');
console.log('kind=timeline                ', await g(18878,'kind=timeline'));
console.log('kind=timeline&evt=kill       ', await g(18878,'kind=timeline&evt=kill'));
console.log('kind=timeline&map=gm_flatgrass', await g(18878,'kind=timeline&map=gm_flatgrass'));
console.log('=== traversal on 18878 ===');
for (const p of ['/../stats-cache.json','/..%2fstats-cache.json','/%2e%2e/stats-cache.json','/app/js/../../stats-cache.json']) {
  try { const r = await fetch('http://127.0.0.1:18878'+p,{cache:'no-store'}); console.log(p, '->', r.status, (await r.text()).slice(0,40)); }
  catch(e){ console.log(p,'-> THROW',e.message); }
}
console.log('alive after traversal?', (await fetch('http://127.0.0.1:18878/__stamp')).status);
