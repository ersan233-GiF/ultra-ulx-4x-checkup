
import fs from 'node:fs';
const src = JSON.parse(fs.readFileSync('D:/程序/harness远程/ultra-ulx-4x-体检/design/stats-cache.json','utf8'));
const old = src['timeline'];
const fresh = {};
fresh['timeline:' + JSON.stringify({limit:200})] = { at: old.at, data: old.data };
const root = 'D:/程序/harness远程/ultra-ulx-4x-体检/_rev_tmproot';
fs.mkdirSync(root, {recursive:true});
fs.writeFileSync(root + '/stats-cache.json', JSON.stringify(fresh));
console.log('wrote:', Object.keys(fresh).join(' | '), 'events=', old.data.events.length);
