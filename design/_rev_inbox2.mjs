
const sleep = ms => new Promise(r=>setTimeout(r,ms));
await sleep(2000);
import fs from 'node:fs';
const INBOX = 'E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge/inbox';
console.log('probe survived startup?', fs.existsSync(INBOX + '/_rev_probe.json'));
console.log('inbox count now:', fs.readdirSync(INBOX).length);
const r = await fetch('http://127.0.0.1:18878/__stamp');
console.log('server alive:', r.status, await r.text());
try { fs.unlinkSync(INBOX + '/_rev_probe.json'); console.log('probe cleaned up by me'); } catch(e) { console.log('probe already gone'); }
