// dsh-bridge.mjs — Node driver for the DSH Bridge GMod addon.
// Transport: garrysmod/data/dsh_bridge/inbox/<id>.json -> outbox/<id>.json
//
//   import { send, luaServer, luaClient, js, panel, capture } from './dsh-bridge.mjs';
//
// Every call returns { ok, data, error, realm, ms } or { error: 'timeout' }.

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const GMOD_ROOT = String.raw`E:\steam\steamapps\common\GarrysMod`;
export const GMOD_DIR = path.join(GMOD_ROOT, 'garrysmod');
export const DATA = path.join(GMOD_DIR, 'data');
export const BRIDGE = path.join(DATA, 'dsh_bridge');
export const SHOTS = String.raw`D:\程序\harness远程\ultra-ulx-4x-体检\ingame`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ensureDirs() {
  for (const d of ['inbox', 'outbox', 'jsout']) fs.mkdirSync(path.join(BRIDGE, d), { recursive: true });
}

export function status() {
  const p = path.join(BRIDGE, 'status.json');
  if (!fs.existsSync(p)) return { alive: false, reason: 'no status.json' };
  const age = (Date.now() - fs.statSync(p).mtimeMs) / 1000;
  let data = null;
  try { data = JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
  return { alive: age <= 3, ageSeconds: +age.toFixed(2), ...(data || {}) };
}

export async function waitForBridge(timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const s = status();
    if (s.alive) return s;
    await sleep(400);
  }
  return status();
}

export async function send(action, payload = {}, timeoutMs = 15000) {
  ensureDirs();
  const id = randomUUID().replace(/-/g, '');
  const req = path.join(BRIDGE, 'inbox', id + '.json');
  const res = path.join(BRIDGE, 'outbox', id + '.json');
  fs.writeFileSync(req, JSON.stringify({ id, action, payload }), 'utf8');
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fs.existsSync(res)) {
      const txt = fs.readFileSync(res, 'utf8');
      try { fs.unlinkSync(res); } catch {}
      try { return JSON.parse(txt); } catch { return { ok: false, error: 'bad json: ' + txt.slice(0, 200), id }; }
    }
    await sleep(120);
  }
  try { fs.unlinkSync(req); } catch {}
  return { id, ok: false, error: 'timeout after ' + timeoutMs + 'ms', action };
}

// ---- convenience wrappers -------------------------------------------------

export const caps = () => send('capabilities');
export const ping = () => send('ping');
export const luaServer = (code, ms) => send('lua', { code }, ms);
export const luaClient = (code, ms) => send('client', { action: 'lua', payload: { code } }, ms);
export const consoleServer = (cmd) => send('console', { cmd });
export const consoleClient = (cmd) => send('client', { action: 'console', payload: { cmd } });
export const players = () => send('players');
export const errors = (limit = 20) => send('errors', { limit });

export const panel = (spec) => send('client', { action: 'panel', payload: spec });
export const panelOpen = (id, url, opts = {}) =>
  panel({ op: 'open', id, url, x: opts.x ?? 0, y: opts.y ?? 0, w: opts.w ?? 960, h: opts.h ?? 540 });
export const panelClose = (id) => panel({ op: 'close', id });
export const panels = () => send('client', { action: 'panels', payload: {} });

/** Evaluate JavaScript inside a live DHTML panel; resolves with the value. */
export const js = (code, panelId = 'main', ms = 15000) =>
  send('client', { action: 'js', payload: { panel: panelId, code } }, ms);

export const vguiDump = (depth = 4) => send('client', { action: 'vgui_dump', payload: { depth } }, 20000);
export const vguiFind = (cls) => send('client', { action: 'vgui_find', payload: { class: cls } }, 20000);

/** Convenience: wait for a panel's document to reach readyState complete. */
export async function waitForPage(panelId = 'main', timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await js('document.readyState', panelId, 6000);
    if (r.ok && r.data && r.data.value === 'complete') return true;
    await sleep(400);
  }
  return false;
}

/** DPI-aware window screenshot (sees VGUI/DHTML, unlike render.Capture). */
export function capture(outPath) {
  const script = path.join(SHOTS, 'capture-window-dpi.ps1');
  const res = spawnSync('powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-OutputPath', outPath],
    { encoding: 'utf8' });
  try { return JSON.parse((res.stdout || '').trim()); } catch { return { ok: false, raw: res.stdout, err: res.stderr }; }
}

export { sleep };
