/**
 * _server.mjs -- static server with file watching, for the live preview console.
 *
 *   node design/_server.mjs <root> 18877
 *
 * Two endpoints beyond plain file serving:
 *   GET /__stamp   fingerprint of every watched file; the page polls it
 *   GET /__events  SSE stream, one message per change
 *
 * Why a fingerprint poll instead of a timed reload:
 *   the owner explicitly rejects pages reloading on their own, so a push only happens
 *   when file content actually changed. The fingerprint hashes mtime and size.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(process.argv[2] || ".");
const PORT = Number(process.argv[3] || 18877);
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json; charset=utf-8" };

/** Collect every file worth watching. */
function collect(dir, out, depth) {
  if (depth > 4) return out;
  let items = [];
  try { items = fs.readdirSync(dir); } catch { return out; }
  for (const it of items) {
    if (it === "node_modules" || it.startsWith(".") || it === "snapshots" || it === "shots") continue;
    const p = path.join(dir, it);
    let st;
    try { st = fs.statSync(p); } catch { continue; }
    if (st.isDirectory()) collect(p, out, depth + 1);
    else if (/\.(js|css|html|json)$/.test(it)) out.push(p);
  }
  return out;
}

let watched = [];
let stamp = "";
function rescan() {
  watched = collect(ROOT, [], 0);
  const h = crypto.createHash("md5");
  for (const f of watched.sort()) {
    try { const st = fs.statSync(f); h.update(f + ":" + st.mtimeMs + ":" + st.size); } catch {}
  }
  return h.digest("hex").slice(0, 12);
}



stamp = rescan();

/** Connected SSE clients. */
const clients = new Set();

/* Rescan once per second and push to every SSE client when the fingerprint moves. */
setInterval(() => {
  const next = rescan();
  if (next === stamp) return;
  stamp = next;
  for (const res of clients) { try { res.write("data: " + stamp + "\n\n"); } catch {} }
}, 1000);


/* ============================================================
 * Bridge proxy: expose live game data to the browser.
 *
 * The browser cannot read data/dsh_bridge directly, but it can fetch this server,
 * so the server does the file exchange on its behalf.
 *
 *   GET /__player   name, steamid, steamid64, ping, online seconds
 *   GET /__avatar   the real Steam avatar as PNG
 * ============================================================ */
import { execFile } from 'node:child_process';

/* Bridge paths, declared before anything that uses them. A startup sweep further down once
   referenced these while they were in the temporal dead zone; it threw and the empty catch
   hid it, so the sweep had never run. */
const BRIDGE = 'E:/steam/steamapps/common/GarrysMod/garrysmod/data/dsh_bridge';
const INBOX = path.join(BRIDGE, 'inbox');
const OUTBOX = path.join(BRIDGE, 'outbox');

/* Clear stale requests on start; anything the game never consumed would pile up. */
try {
  if (fs.existsSync(INBOX)) for (const f of fs.readdirSync(INBOX)) { try { fs.unlinkSync(path.join(INBOX, f)); } catch {} }
  if (fs.existsSync(OUTBOX)) for (const f of fs.readdirSync(OUTBOX)) { try { fs.unlinkSync(path.join(OUTBOX, f)); } catch {} }
} catch {}

/* Backoff state: slow down when the game stops answering, so the inbox cannot flood. */
let bridgeDownUntil = 0;
let bridgeDownStreak = 0;

function bridgeCall(action, payload, timeoutMs) {
  return new Promise((resolve) => {
    if (!fs.existsSync(INBOX)) { resolve({ err: "bridge directory not found" }); return; }
    if (!payload || !payload.__probe) {
      if (Date.now() < bridgeDownUntil) {
        resolve({ err: "game not responding, backing off " + Math.ceil((bridgeDownUntil - Date.now()) / 1000) + "s" });
        return;
      }
    } else {
      delete payload.__probe;
    }
    const id = "srv" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try { fs.writeFileSync(path.join(INBOX, id + ".json"), JSON.stringify({ id, action, payload })); }
    catch (e) { resolve({ err: "inbox write failed: " + e.message }); return; }
    const out = path.join(OUTBOX, id + ".json");
    const t0 = Date.now();
    const tick = () => {
      if (fs.existsSync(out)) {
        let raw = "";
        try { raw = fs.readFileSync(out, "utf8"); fs.unlinkSync(out); } catch {}
        bridgeDownStreak = 0; bridgeDownUntil = 0;   /* Any reply clears the backoff. */
        try { resolve(JSON.parse(raw)); } catch { resolve({ err: "could not parse the reply" }); }
        return;
      }
      if (Date.now() - t0 > (timeoutMs || 8000)) {
        /* Timeout: delete the request rather than leaving it to pile up in the inbox. */
        try { fs.unlinkSync(path.join(INBOX, id + ".json")); } catch {}
        bridgeDownStreak++;
        /* Consecutive failures back off: three strikes then 15s, doubling, capped at 5 minutes. */
        const wait = Math.min(300000, 15000 * Math.pow(2, Math.max(0, bridgeDownStreak - 3)));
        bridgeDownUntil = Date.now() + wait;
        resolve({ err: "timeout (game not running?), backing off " + Math.round(wait / 1000) + "s" });
        return;
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

/* Player data comes from client Lua; the server realm is not involved. */
const PLAYER_CODE = [
  "local ply = LocalPlayer()",
  "if not IsValid(ply) then return { err = \"no player\" } end",
  "return {",
  "  name = ply:Nick(),",
  "  steamid = ply:SteamID(),",
  "  steamid64 = ply:SteamID64(),",
  "  ping = ply:Ping(),",
  "  map = game.GetMap(),",
  "  players = #player.GetAll(),",
  "  admin = ply:IsAdmin(),",
  "  superadmin = ply:IsSuperAdmin(),",
  "  serverName = GetConVarString(\"hostname\")",
  "}",
].join("\n");

async function playerData() {
  const r = await bridgeCall("client", { action: "lua", payload: { code: PLAYER_CODE } }, 8000);
  const d = r && r.data && r.data.result;
  if (d && d.name) {
    /* Persist on success so the browser still shows real data while the game is closed. */
    try { fs.writeFileSync(PLAYER_CACHE, JSON.stringify({ at: Date.now(), data: d }, null, 1)); } catch {}
    return d;
  }
  /* Bridge down: fall back to the last good snapshot and mark it stale. */
  try {
    const c = JSON.parse(fs.readFileSync(PLAYER_CACHE, "utf8"));
    if (c && c.data) return Object.assign({}, c.data, { stale: true, cachedAt: c.at });
  } catch {}
  return { err: (r && r.err) || "no data" };
}

/* Avatar: render an AvatarImage in game, capture in the background, crop, cache by steamid64. */
const PLAYER_CACHE = path.join(ROOT, 'player-cache.json');
const AVATAR_CACHE = path.join(ROOT, 'app', 'img', 'avatar.png');
const AVATAR_META  = path.join(ROOT, 'app', 'img', 'avatar.json');
let avatarBusy = false;

function renderAvatarInGame(steamid64) {
  return new Promise((resolve) => {
    const lua = [
      "if IsValid(DSH.AvBig) then DSH.AvBig:Remove() end",
      "local p = vgui.Create(\"AvatarImage\")",
      "p:SetSize(256, 256)",
      "p:SetPos(20, 20)",
      "p:SetSteamID(\"" + steamid64 + "\", 256)",
      "DSH.AvBig = p",
      "return { ok = IsValid(p) }",
    ].join("\n");
    bridgeCall("client", { action: "lua", payload: { code: lua } }, 10000).then(async (r) => {
      await new Promise((x) => setTimeout(x, 8000));   /* Wait for the avatar download. */
      const ps = [
        "Add-Type -AssemblyName System.Drawing",
        'Add-Type -Namespace BG -Name Api -MemberDefinition \'[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r); [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags); [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }\'',
        '$p = Get-Process -Name gmod -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1',
        'if (-not $p) { "NOGAME"; exit }',
        '$r = New-Object BG.Api+RECT',
        '$null = [BG.Api]::GetWindowRect($p.MainWindowHandle, [ref]$r)',
        '$w = $r.R - $r.L; $h = $r.B - $r.T',
        '$bmp = New-Object System.Drawing.Bitmap $w, $h',
        '$g = [System.Drawing.Graphics]::FromImage($bmp)',
        '$dc = $g.GetHdc()',
        '$null = [BG.Api]::PrintWindow($p.MainWindowHandle, $dc, 2)',
        '$g.ReleaseHdc($dc)',
        '$crop = New-Object System.Drawing.Bitmap 258, 258',
        '$g2 = [System.Drawing.Graphics]::FromImage($crop)',
        '$g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic',
        '$g2.DrawImage($bmp, (New-Object System.Drawing.Rectangle 0,0,258,258), (New-Object System.Drawing.Rectangle 20,18,258,258), [System.Drawing.GraphicsUnit]::Pixel)',
        '$small = New-Object System.Drawing.Bitmap 128, 128',
        '$g3 = [System.Drawing.Graphics]::FromImage($small)',
        '$g3.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic',
        '$g3.DrawImage($crop, 0, 0, 128, 128)',
        '$small.Save("AVATAR_PATH", [System.Drawing.Imaging.ImageFormat]::Png)',
        '$small.Dispose(); $g3.Dispose(); $crop.Dispose(); $g2.Dispose(); $bmp.Dispose(); $g.Dispose()',
        '"OK"'
      ].join("\n").replace("AVATAR_PATH", AVATAR_CACHE.replace(/\\/g, "\\\\"));
      fs.mkdirSync(path.dirname(AVATAR_CACHE), { recursive: true });
      execFile("pwsh", ["-NoProfile", "-Command", ps], { timeout: 60000 }, (err) => {
        /* Remove the temporary in-game panel. */
        bridgeCall("client", { action: "lua", payload: { code: "if IsValid(DSH.AvBig) then DSH.AvBig:Remove() end return 1" } }, 6000);
        if (!err && fs.existsSync(AVATAR_CACHE) && fs.statSync(AVATAR_CACHE).size > 1000) {
          fs.writeFileSync(AVATAR_META, JSON.stringify({ steamid64, at: Date.now(), size: fs.statSync(AVATAR_CACHE).size }));
          resolve(true);
        } else resolve(false);
      });
    });
  });
}

/* ============================================================
 * P2 query proxy: expose the six ULX_STATS queries to the browser.
 *
 * This calls the same server functions the net protocol would, rather than
 * reimplementing them, so the browser shows the result of the real path.
 * ============================================================ */
const STATS_CACHE = path.join(ROOT, 'stats-cache.json');
let statsCache = {};
try { statsCache = JSON.parse(fs.readFileSync(STATS_CACHE, "utf8")); } catch {}

/**
 * Serialize a JS value as a Lua literal.
 *
 * JSON is not Lua. {"limit":5} is a syntax error in Lua; the table constructor is
 * {limit = 5}. Sending JSON here made every server side query with options fail with
 * "attempt to call a string value", and the caller silently fell back to the cache.
 *
 * Two further traps this has to avoid, both reachable from the URL:
 *   JSON.stringify emits \u0001 for a control character, which LuaJIT cannot parse.
 *   A reserved word such as end or not is not a valid bare table key.
 */
const LUA_ESC = { "\\": "\\\\", '"': '\\"', "\n": "\\n", "\r": "\\r", "\t": "\\t", "\b": "\\b", "\f": "\\f" };
const LUA_RESERVED = /^(and|break|do|else|elseif|end|false|for|function|goto|if|in|local|nil|not|or|repeat|return|then|true|until|while)$/;

/** Quote one Lua string. Control characters use a three digit decimal escape. */
function luaStr(s) {
  return '"' + String(s).replace(/[\\"\u0000-\u001f\u007f]/g, function (c) {
    return LUA_ESC[c] || "\\" + String(c.codePointAt(0)).padStart(3, "0");
  }) + '"';
}

function toLua(v) {
  if (v === null || v === undefined) return "nil";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "nil";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "string") return luaStr(v);
  if (Array.isArray(v)) return "{" + v.map(toLua).join(",") + "}";
  if (typeof v === "object") {
    const parts = [];
    for (const k of Object.keys(v)) {
      // A bare key must be an identifier and must not be a reserved word;
      // anything else is written in bracket form rather than dropped.
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && !LUA_RESERVED.test(k)) parts.push(k + " = " + toLua(v[k]));
      else parts.push("[" + luaStr(k) + "] = " + toLua(v[k]));
    }
    return "{" + parts.join(",") + "}";
  }
  return "nil";
}

function queryLua(kind, opts) {
  /* One call into the server dispatcher. Enumerating the kinds here a second time is what
     let the player query break: that one takes a sid string rather than an options table. */
  const code = [
    "if not ulx.stats or not ulx.stats.api then return { err = \"P2 not loaded\" } end",
    "local ply = player.GetAll()[1]",
    "local d, e = ulx.stats.api.query(" + JSON.stringify(kind) + ", ply, " + toLua(opts || {}) + ")",
    "if d == nil then return { err = e or \"no data\" } end",
    "return { ok = true, data = d }",
  ].join("\n");
  return bridgeCall("lua", { code }, 9000).then((r) => {
    const d = r && r.data && r.data.result;
    if (d && d.ok) return d.data;
    return null;
  });
}

async function statsData(kind, opts) {
  /* Prefer caller supplied options, including filters; defaults fill the gaps. */
  let o = Object.assign({}, opts || {});
  if (kind === "timeline") { o.limit = Number(o.limit) || 200; if (o.since) o.since = Number(o.since); }
  /* Setting both hours and bucket defaulted whenever hours was missing meant a
     request that supplied only bucket had its bucket overwritten. Judge them apart. */
  if (kind === "curve") {
    if (!o.hours)  o.hours  = 24;
    if (!o.bucket) o.bucket = 3600;
  }
  const ck = kind + ":" + JSON.stringify(o);   /* The cache key must include the filters, or filtered results overwrite each other. */
  const live = await queryLua(kind, o);
  if (live) {
    statsCache[ck] = { at: Date.now(), data: live };
    try { fs.writeFileSync(STATS_CACHE, JSON.stringify(statsCache)); } catch {}
    const echo2 = { req: {} };
    ["hours", "bucket", "limit", "evt", "map", "actor", "since", "sid"].forEach(function (k) {
      if (o[k] !== undefined) echo2.req[k] = (k === "evt" || k === "map" || k === "actor" || k === "sid") ? o[k] : Number(o[k]);
    });
    return Object.assign({}, live, echo2);
  }
  /* Fallback order:
     1) the filtered cache entry for the same filter set
     2) the unfiltered cache entry, filtered here. One unfiltered fetch is enough
        for the browser filters to really narrow instead of doing nothing. */
  let c = statsCache[ck];
  /* On an exact key miss fall back to the unfiltered entry, filters or not:
     the unfiltered entry is the full set, a filtered one is a subset of it. */
  if (!c) {
    const base = statsCache[kind];
    if (base) {
      /* Only the timeline is filtered here. A curve carries points, not events, so */
      if (kind === "timeline") {
        const flt = (base.data.events || []).filter(function (e) {
          if (opts.evt && e.evt !== opts.evt) return false;
          if (opts.map && e.map !== opts.map) return false;
          if (opts.actor && e.actor !== opts.actor) return false;
          if (opts.since && Number(e.ts) < Number(opts.since)) return false;
          return true;
        });
        c = { at: base.at, data: Object.assign({}, base.data, { events: flt.slice(0, o.limit || flt.length), limit: o.limit || base.data.limit }) };
      } else {
  /* Non-timeline: pass through. The requested bucket may not have been applied,
     so report bucketServed and let the UI say so instead of pretending. */
  c = { at: base.at, data: base.data, bucketServed: base.data.bucket || null };
      }
    }
  }
  /* Echo the request options. An assertion can only prove the parameters arrived
     if it can see them; otherwise it only ever reads cached values. */
  const echo = { req: {} };
  ["hours", "bucket", "limit", "evt", "map", "actor", "since", "sid"].forEach(function (k) {
    if (o[k] !== undefined) echo.req[k] = (k === "evt" || k === "map" || k === "actor" || k === "sid") ? o[k] : Number(o[k]);
  });
  if (c) return Object.assign({}, c.data, { stale: true, cachedAt: c.at }, echo);
  return { err: "no data (game offline and no cache)" };
}

async function avatarData() {
  const p = await playerData();
  if (!p || !p.steamid64) return null;
  let meta = null;
  try { meta = JSON.parse(fs.readFileSync(AVATAR_META, "utf8")); } catch {}
  const fresh = meta && meta.steamid64 === p.steamid64 && fs.existsSync(AVATAR_CACHE);
  if (!fresh && !avatarBusy) {
    avatarBusy = true;
    await renderAvatarInGame(p.steamid64);
    avatarBusy = false;
  }
  return fs.existsSync(AVATAR_CACHE) ? fs.readFileSync(AVATAR_CACHE) : null;
}

/* Probe every 10s while backing off, so a returning game recovers immediately. */
setInterval(() => {
  if (Date.now() >= bridgeDownUntil) return;
  bridgeCall("ping", { __probe: true }, 4000).then((r) => {
    if (r && r.data && r.data.pong) {
      bridgeDownStreak = 0;
      bridgeDownUntil = 0;
      console.log("[bridge] game is back, backoff cleared");
    }
  });
}, 10000);

const srv = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);

  if (url === "/__stamp") {
    res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store", });
    res.end(stamp);
    return;
  }
  if (url === "/__events") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "Connection": "keep-alive", });
    res.write("data: " + stamp + "\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  if (url === "/__player") {
    playerData().then((d) => {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", });
      res.end(JSON.stringify(d));
    });
    return;
  }
  if (url.indexOf("/__stats") === 0) {
    /* url has already had its query stripped, so read req.url for the parameters. */
    const raw = req.url || "";
    const m = raw.match(/[?&]kind=([^&]+)/);
    const kind = m ? decodeURIComponent(m[1]) : "counters";
    /* Filter parameters must be forwarded. Sending only kind left every browser
   filter inert: the request URL never changed. */
    const q = {};
    try {
      /* Forward every query parameter and block only dangerous keys. A whitelist
         needs updating for each new query and was missed twice: the timeline opts
         and the player sid. */
      const BLOCK = { kind: 1, __proto__: 1, constructor: 1, prototype: 1 };
      const usp = new URL(raw, "http://127.0.0.1").searchParams;
      usp.forEach(function (v, k) {
        if (v === "" || BLOCK[k]) return;
        if (q[k] === undefined) q[k] = v;
      });
    } catch (e) {}
    statsData(kind, q).then((d) => {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", });
      res.end(JSON.stringify(d));
    });
    return;
  }
  if (url === "/__avatar") {
    avatarData().then((buf) => {
      if (!buf) { res.writeHead(404); res.end("no avatar"); return; }
      res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "no-store", });
      res.end(buf);
    });
    return;
  }

  let p = url === "/" ? "/index.html" : url;
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404); res.end("404"); return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(f).pipe(res);
});

/* Fail loudly when the port is taken. A silent exit would leave an older
   instance serving while I believed the new code was live, which has
   produced a wrong conclusion in both directions. */
srv.on("error", function (e) {
  if (e && e.code === "EADDRINUSE") {
    console.error("[FATAL] port " + PORT + " is already in use; this start is void, do not trust it.");
    console.error("[FATAL] kill the old one first: Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*_server.mjs*' } | Stop-Process -Force");
  } else {
    console.error("[FATAL] " + (e && e.message));
  }
  process.exit(9);
});

srv.listen(PORT, "127.0.0.1", function () {
  console.log("[READY] serving " + ROOT);
  console.log("[READY] http://127.0.0.1:" + PORT + "/  stamp " + stamp + "  pid " + process.pid);
});
