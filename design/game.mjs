/**
 * game.mjs -- GMod process and bridge helpers.
 *
 *   import { ensureGame, restartGame, bridgeAlive, step } from "file:///D:/.../design/game.mjs"
 *
 * Why this exists: the game hung five times across this project. The observable
 * signature is always the same -- status.json stops updating (the bridge timer is
 * dead) while the process still answers Windows messages, and only killing it
 * recovers. Dense bridge traffic, especially repeated include() calls, precedes it.
 *
 * Do not treat a hang as fatal. Detect it and restart.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const GM = 'E:/steam/steamapps/common/GarrysMod';
const EXE = path.join(GM, 'bin/win64/gmod.exe');
const DATA = path.join(GM, 'garrysmod/data/dsh_bridge');
const INBOX = path.join(DATA, 'inbox');
const OUTBOX = path.join(DATA, 'outbox');
const STATUS = path.join(DATA, 'status.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function ps(command) {
  return execFileSync('pwsh', ['-NoProfile', '-Command', command], { encoding: 'utf8' });
}

/** Age of status.json in seconds. The bridge rewrites it every second. */
export function statusAge() {
  try { return (Date.now() - fs.statSync(STATUS).mtimeMs) / 1000; } catch { return Infinity; }
}

/** True when the bridge timer is running, i.e. Lua is not stuck. */
export function bridgeAlive(maxAgeSec = 6) {
  return statusAge() < maxAgeSec;
}

export function clearBridge() {
  for (const dir of [INBOX, OUTBOX]) {
    try { for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f)); } catch {}
  }
}

export function killGame() {
  ps('Get-Process -Name gmod -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep -Seconds 5; "killed"');
  clearBridge();
}

export async function startGame() {
  ps("Start-Process -FilePath '" + EXE + "' -ArgumentList @('-console','+map gm_construct'); 'started'");
}

/** Wait until status.json is fresh. Returns true on success. */
export async function waitReady(maxSec = 180) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxSec * 1000) {
    if (bridgeAlive()) return true;
    await sleep(5000);
  }
  return false;
}

/** Restart the game and wait for the bridge. */
export async function restartGame() {
  killGame();
  await startGame();
  return waitReady();
}

/**
 * Ensure a usable game: reuse a live one, restart a hung one.
 * Returns { ok, restarted }.
 */
export async function ensureGame() {
  if (bridgeAlive()) return { ok: true, restarted: false };
  const had = ps("if (Get-Process -Name gmod -ErrorAction SilentlyContinue) { 'yes' } else { 'no' }").trim();
  const restarted = had === 'yes';
  const ok = await restartGame();
  return { ok, restarted };
}

/** Send one short Lua chunk and wait for the reply. Returns the result or "__TIMEOUT__". */
export async function step(code, timeoutMs = 15000) {
  const id = "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  fs.writeFileSync(path.join(INBOX, id + ".json"), JSON.stringify({ id, action: "lua", payload: { code } }), "utf8");
  const f = path.join(OUTBOX, id + ".json");
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fs.existsSync(f)) {
      const raw = fs.readFileSync(f, "utf8");
      try { fs.unlinkSync(f); } catch {}
      try { return (JSON.parse(raw).data || {}).result; } catch { return { __bad: raw.slice(0, 120) }; }
    }
    await sleep(200);
  }
  try { fs.unlinkSync(path.join(INBOX, id + ".json")); } catch {}
  return "__TIMEOUT__";
}

/**
 * Reload the three stats modules in dependency order.
 *
 * Order matters: stats.lua replaces the ulx.stats table, so anything that hung off the
 * old one, which is stats_export and stats_api, must be reloaded too. Reloading only
 * stats.lua leaves ulx.stats.export pointing at a dead table, and every export step then
 * returns nothing without an error. That cost a confusing debugging session.
 */
export async function reloadStats() {
  const out = {};
  out.stats  = await step('ulx.stats = nil local ok,e = pcall(include, "ulx/modules/sv/stats.lua") return { ok = ok, err = ok and "none" or tostring(e) }');
  out.export = await step('ulx.stats.export = nil local ok,e = pcall(include, "ulx/modules/sv/stats_export.lua") return { ok = ok, err = ok and "none" or tostring(e) }');
  out.api    = await step('ulx.stats.api = nil local ok,e = pcall(include, "ulx/modules/sv/stats_api.lua") return { ok = ok, err = ok and "none" or tostring(e) }');
  return out;
}
