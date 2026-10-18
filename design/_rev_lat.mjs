
const B = 'http://127.0.0.1:18878';
const qs = ['kind=curve&hours=24&bucket=3600','kind=timeline&evt=kill','kind=player&sid=76561198866528219','kind=online','kind=counters','kind=curve&hours=24&bucket=3600','kind=timeline&evt=chat','kind=online'];
for (const q of qs) {
  const t0 = Date.now();
  const r = await fetch(B + '/__stats?' + q, { cache: 'no-store' });
  const t = await r.text();
  console.log(String(Date.now() - t0).padStart(6) + ' ms  ' + q.padEnd(42) + '  ' + t.slice(0, 60));
}
console.log('--- bridge dir? ---');
const fs = await import('node:fs');
for (const p of ['E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge','E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge/inbox','E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge/outbox']) {
  let n = '-'; try { n = fs.readdirSync(p).length + ' files'; } catch (e) { n = e.code; }
  console.log('  ', p, '->', n);
}
