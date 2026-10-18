
import fs from 'node:fs';
const INBOX = 'E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge/inbox';
const OUTBOX = 'E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge/outbox';
console.log('INBOX files (name | mtime):');
for (const f of fs.readdirSync(INBOX)) {
  const st = fs.statSync(INBOX + '/' + f);
  console.log('  ', f, '|', new Date(st.mtimeMs).toISOString());
}
console.log('OUTBOX files:', fs.readdirSync(OUTBOX).join(', '));
// controlled probe: does startup cleanup remove it?
fs.writeFileSync(INBOX + '/_rev_probe.json', JSON.stringify({id:'_rev_probe',action:'ping',payload:{}}));
console.log('probe written:', fs.existsSync(INBOX + '/_rev_probe.json'));
