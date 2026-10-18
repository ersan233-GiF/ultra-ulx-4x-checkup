
const B = 'http://127.0.0.1:18878';
async function probe(path) {
  try {
    const r = await fetch(B + path, { cache: 'no-store' });
    const t = await r.text();
    return r.status + ' ' + JSON.stringify(t.slice(0, 80));
  } catch (e) { return 'THROW ' + e.message; }
}
console.log('1 alive?          ', await probe('/__stamp'));
console.log('2 malformed %ZZ   ', await probe('/%ZZ'));
await new Promise(r => setTimeout(r, 800));
console.log('3 alive after?    ', await probe('/__stamp'));
console.log('4 malformed in qs ', await probe('/__stats?kind=curve&x=%ZZ'));
await new Promise(r => setTimeout(r, 800));
console.log('5 alive after?    ', await probe('/__stamp'));
console.log('6 traversal       ', await probe('/../stats-cache.json'));
console.log('7 encoded traversal', await probe('/..%2fstats-cache.json'));
console.log('8 bad decode in path', await probe('/app/%E4%B8%AD.js'));
console.log('9 alive final?    ', await probe('/__stamp'));
