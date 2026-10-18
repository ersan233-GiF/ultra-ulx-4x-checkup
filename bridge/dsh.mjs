#!/usr/bin/env node
// dsh.mjs — command line for the DSH Bridge GMod addon.
//
//   node dsh.mjs status
//   node dsh.mjs caps
//   node dsh.mjs lua-server "return game.GetMap()"
//   node dsh.mjs lua-client "return ScrW()"
//   node dsh.mjs js "document.title" [panelId]
//   node dsh.mjs panel-open proto asset://garrysmod/html/ulxproto/index.html 960 540
//   node dsh.mjs panel-close proto
//   node dsh.mjs panels
//   node dsh.mjs vgui-find DFrame
//   node dsh.mjs vgui-dump 3
//   node dsh.mjs shot out.png
//   node dsh.mjs errors

import * as B from './dsh-bridge.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const show = (v) => console.log(JSON.stringify(v, null, 2));

try {
  switch (cmd) {
    case 'status': show(B.status()); break;
    case 'caps': show((await B.caps()).data); break;
    case 'ping': show((await B.ping()).data); break;
    case 'lua-server': show(await B.luaServer(rest.join(' '))); break;
    case 'lua-client': show(await B.luaClient(rest.join(' '))); break;
    case 'js': show(await B.js(rest[0], rest[1] || 'proto')); break;
    case 'panel-open': show(await B.panelOpen(rest[0], rest[1], { w: +rest[2] || 960, h: +rest[3] || 540 })); break;
    case 'panel-close': show(await B.panelClose(rest[0])); break;
    case 'panels': show(await B.panels()); break;
    case 'vgui-find': show(await B.vguiFind(rest[0])); break;
    case 'vgui-dump': show(await B.vguiDump(+rest[0] || 3)); break;
    case 'shot': show(B.capture(rest[0] || 'shot.png')); break;
    case 'errors': show((await B.errors(+rest[0] || 20)).data); break;
    default:
      console.log('usage: node dsh.mjs <status|caps|ping|lua-server|lua-client|js|panel-open|panel-close|panels|vgui-find|vgui-dump|shot|errors> [args]');
      process.exit(cmd ? 1 : 0);
  }
} catch (e) {
  console.error('ERR', e && e.message);
  process.exit(1);
}
