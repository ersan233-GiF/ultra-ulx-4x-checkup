
import fs from 'node:fs';
import path from 'node:path';
const DIR = 'D:/程序/harness远程/ultra-ulx-4x-体检/design';
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export async function open() {
  const list = await (await fetch('http://127.0.0.1:9334/json/list')).json();
  const tab = list.find(x => x.type === 'page' && x.url.includes('preview'));
  if (!tab) throw new Error('找不到预览页');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(res => { ws.onopen = res; });
  let id = 0; const pend = new Map(); const errs = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errs.push(((d.exception && d.exception.description) || d.text || '?').split('\n')[0]); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { errs.push('console.error: ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 120)); }
  };
  const send = (me, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: me, params: p })); });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { returnByValue: true, expression: e, awaitPromise: true }); if (r.result && r.result.exceptionDetails) return 'EXC:' + JSON.stringify(r.result.exceptionDetails.text || r.result.exceptionDetails.exception); return r.result.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  return { send, ev, errs, close: () => ws.close() };
}

export const IN = (body) => '(function(){var w=document.getElementById("frame").contentWindow;var d=w.document;' + body + '})()';

/** 等到 iframe 里开机动画落到终态（ulx-anim-init 被摘掉） */
export async function waitSettled(c, ms = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const r = await c.ev(IN('return d.documentElement.className.indexOf("ulx-anim-init")<0;'));
    if (r === true) return true;
    await sleep(400);
  }
  return false;
}

/** 幂等地把页面切到 id，返回切换后的状态（失败重试） */
export async function ensurePage(c, id) {
  for (let i = 0; i < 4; i++) {
    const cur = await c.ev(IN('return (w.ULX_PAGES&&w.ULX_PAGES.current())||null;'));
    if (cur === id) return { ok: true, tries: i, cur };
    await c.ev(IN('var b=d.querySelector(".sidebar-btn[data-module=logs]");if(b&&!b.classList.contains("is-selected"))b.click();return 1;'));
    await sleep(500);
    await c.ev(IN('var b=d.querySelector("#ulx-sp-body .ulx-nav-item[data-page=' + id + ']");if(b)b.click();return !!b;'));
    await sleep(900);
  }
  const cur = await c.ev(IN('return (w.ULX_PAGES&&w.ULX_PAGES.current())||null;'));
  return { ok: cur === id, tries: 4, cur };
}

export async function shotPanel(c, name) {
  const geo = JSON.parse(await c.ev('JSON.stringify((function(){var f=document.getElementById("frame");var fr=f.getBoundingClientRect();var w=f.contentWindow;var p=w.document.getElementById("ulx-canvas").getBoundingClientRect();var mp=w.document.getElementById("ulx-mainpanel").getBoundingClientRect();return {fx:fr.x,fy:fr.y,sc:fr.width/w.innerWidth,px:p.x,py:p.y,mx:mp.x,my:mp.y,mw:mp.width,mh:mp.height};})())'));
  const clip = { x: geo.fx + geo.mx * geo.sc, y: geo.fy + geo.my * geo.sc, width: geo.mw * geo.sc, height: geo.mh * geo.sc, scale: 1 };
  const s = await c.send('Page.captureScreenshot', { format: 'png', clip });
  fs.writeFileSync(path.join(DIR, 'shots', name), Buffer.from(s.result.data, 'base64'));
  return { file: name, clip: [Math.round(clip.x), Math.round(clip.y), Math.round(clip.width), Math.round(clip.height)] };
}

export const stub = (map) => IN('if(!w.__origFetch){w.__origFetch=w.fetch;}w.__hits=[];w.fetch=function(u){w.__hits.push(String(u));var k=String(u).split("kind=")[1]||"";k=k.split("&")[0];var m=' + JSON.stringify(JSON.stringify(map)) + ';m=JSON.parse(m);return Promise.resolve({json:function(){return Promise.resolve(m[k]||{});}});};return 1;');
export const failFetch = () => IN('if(!w.__origFetch){w.__origFetch=w.fetch;}w.__hits=[];w.fetch=function(u){w.__hits.push(String(u));return Promise.reject(new Error("network down"));};return 1;');
export const unstub = () => IN('if(w.__origFetch){w.fetch=w.__origFetch;}return 1;');
export const getHits = () => IN('return JSON.stringify(w.__hits||[]);');
