
const list = await (await fetch('http://127.0.0.1:9334/json/list')).json();
console.log('TARGETS:');
for (const t of list) console.log(' -', t.type, '|', t.title.slice(0,40), '|', t.url.slice(0, 90));
const ver = await (await fetch('http://127.0.0.1:9334/json/version')).json();
console.log('BROWSER:', ver.Browser, ver['User-Agent'].slice(0,80));
