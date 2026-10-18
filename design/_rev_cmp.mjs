
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
await sleep(1500);
const out = {};
for (const port of [18878, 18877]) {
  try {
    const st = await (await fetch('http://127.0.0.1:' + port + '/__stamp')).text();
    out['stamp' + port] = st;
  } catch (e) { out['stamp' + port] = 'ERR ' + e.message; }
}
// compare a battery of endpoints between my instance and the old one
const QS = [
  'kind=counters', 'kind=timeline', 'kind=timeline&evt=kill', 'kind=timeline&evt=kill&map=gm_construct',
  'kind=timeline&since=9999999999', 'kind=curve&hours=24&bucket=3600', 'kind=curve&hours=24&bucket=600',
  'kind=curve&hours=168&bucket=86400', 'kind=curve&hours=720&bucket=86400',
  'kind=player&sid=76561198866528219', 'kind=player&sid=76561198000000009', 'kind=player',
  'kind=online', 'kind=self', 'kind=definitely_not_a_kind'
];
async function grab(port, qs) {
  const r = await fetch('http://127.0.0.1:' + port + '/__stats?' + qs, { cache: 'no-store' });
  const t = await r.text();
  return t;
}
for (const qs of QS) {
  const a = await grab(18878, qs);
  const b = await grab(18877, qs);
  out[qs] = { same: a === b, mine: a.slice(0, 300) };
}
console.log(JSON.stringify(out, null, 1));
