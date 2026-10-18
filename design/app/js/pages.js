/**
 * pages.js -- main panel pages: online, timeline, curve, my record, player detail.
 *
 * Data comes from ULX_STATS.query in game, or from /__stats through the preview server.
 * Both return the same shape, so page code never needs to know where it runs.
 *
 * Rules:
 *   - all text goes through ULX_TEXT.t, never a literal
 *   - sizes and colours come from CSS classes, never inline
 *   - a page change destroys the old DOM and bumps a sequence number against races
 *   - long lists render 20 rows, the performance point in section 3.5
 */
var ULX_PAGES = (function () {
  'use strict';

  var RENDERERS = {};
  var current = null;

  /* Race guard: show() bumps this. A callback compares its own copy and drops the
     result if it is stale, or a slow reply overwrites the page the user moved to. */
  var seq = 0;
  /* Incremental refresh timer for the online page. It must be cleared on unmount or it leaks. */
  var tick = null;

  /* Virtualisation: render the first N rows only, about 20 per section 3.5. */
  var VISIBLE_ROWS = 20;

  function T(k) { return window.ULX_TEXT ? ULX_TEXT.t(k) : k; }

  /* The server returns error codes such as denied or nosid rather than sentences, so
     an English UI never shows Chinese. Known codes use the dictionary; others fall back. */
  function errText(code, fallbackKey) {
    if (code && T("err." + code) !== "err." + code) return T("err." + code);
    return T(fallbackKey || "err.unknown");
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  /** Seconds to 12:34:56, or 1d 02:03:04 past a day. */
  function fmtDur(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    var d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600);
    var m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    var core = p(h) + ":" + p(m) + ":" + p(s);
    return d > 0 ? d + "d " + core : core;
  }

  /** Unix time to 08-14 15:23. */
  function fmtTime(ts) {
    if (!ts) return T("value.empty");
    var dt = new Date(Number(ts) * 1000);
    if (isNaN(dt.getTime())) return T("value.empty");
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(dt.getMonth() + 1) + "-" + p(dt.getDate()) + " " + p(dt.getHours()) + ":" + p(dt.getMinutes());
  }

  /** GMod sql hands SQL NULL back as the four character string NULL. Treat it as absent. */
  function nz(v) { return (v === "NULL" || v === null || v === undefined) ? "" : v; }

  /** Array fallback so a non-array from the server cannot throw. */
  function arr(v) { return Array.isArray(v) ? v : []; }

  /**
   * Ask the game first, then the preview server.
   * On failure return null and log the exception; never show a stack trace to the user.
   */
  function fetchData(kind, opts, cb) {
    if (window.ULX_STATS && ULX_STATS.query) {
      ULX_STATS.query(kind, opts, function (ok, data, err) {
        if (!ok || !data) { console.warn("[ULX_PAGES]", kind, err); cb(null, err); return; }
        cb(data);
      });
      return;
    }
    var q = "/__stats?kind=" + encodeURIComponent(kind);
    /* opts must be forwarded or every browser side filter does nothing. */
    if (opts) for (var ok in opts) if (opts[ok] !== "" && opts[ok] != null) q += "&" + ok + "=" + encodeURIComponent(opts[ok]);
    fetch(q, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (!d || d.err) { console.warn("[ULX_PAGES]", kind, d && d.err); cb(null, String(d && d.err || "unknown")); } else cb(d); })
      .catch(function (e) { console.warn("[ULX_PAGES]", kind, e); cb(null); });
  }

  /* ============================================================
   * Page: online
   *
   * Section 3.5: live count plus a roster of nick, time, kills, deaths and commands,
   * refreshed every second, virtualised to 20 rows.
   * ============================================================ */
  function renderOnline(box) {
    var my = seq;
    var head = el("div", "ulx-page-head");
    var listBox = el("div", "ulx-tbl-wrap");
    box.appendChild(head);
    box.appendChild(listBox);

    function paintHead(d) {
      head.innerHTML = "";
      head.appendChild(el("span", "ulx-page-k", T("online.count")));
      head.appendChild(el("span", "ulx-page-num", String(d.count || 0)));
      head.appendChild(el("span", "ulx-page-unit", T("unit.people")));
      if (d.stale) head.appendChild(el("span", "ulx-page-stale", T("page.stale")));
    }

    function paintList(players) {
      listBox.innerHTML = "";
      if (!players.length) { listBox.appendChild(el("div", "ulx-page-empty", T("online.empty"))); return; }
      var table = el("div", "ulx-tbl");
      var hrow = el("div", "ulx-tbl-row is-head");
      ["online.nick", "online.time", "online.kills", "online.deaths", "online.cmds"].forEach(function (k) {
        hrow.appendChild(el("span", "ulx-tbl-c", T(k)));
      });
      table.appendChild(hrow);
      /* Truncate the overflow and say how many more there are. */
      var shown = players.slice(0, VISIBLE_ROWS);
      shown.forEach(function (p) {
        var row = el("div", "ulx-tbl-row");
        row.appendChild(el("span", "ulx-tbl-c is-name", p.nick || T("value.empty")));
        row.appendChild(el("span", "ulx-tbl-c", fmtDur(p.seconds)));
        row.appendChild(el("span", "ulx-tbl-c", String(p.kills || 0)));
        row.appendChild(el("span", "ulx-tbl-c", String(p.deaths || 0)));
        row.appendChild(el("span", "ulx-tbl-c", String(p.commands || 0)));
        table.appendChild(row);
      });
      listBox.appendChild(table);
      if (players.length > shown.length) {
        listBox.appendChild(el("div", "ulx-tbl-more",
          T("online.more.pre") + (players.length - shown.length) + T("online.more.post")));
      }
    }

    listBox.appendChild(el("div", "ulx-page-loading", T("page.loading")));

    function pull(first) {
      fetchData("online", null, function (d, code) {
        if (my !== seq) return;                       /* the user moved on, drop it */
        if (!d) { if (first) { listBox.innerHTML = ""; listBox.appendChild(el("div", "ulx-page-empty", errText(code, "online.denied"))); } return; }
        paintHead(d);
        /* Incremental: repaint the list only, leave the header timer alone. */
        paintList(arr(d.players));
      });
    }
    pull(true);
    /* Section 3.5: incremental refresh every second */
    tick = setInterval(function () { if (my === seq) pull(false); }, 1000);
  }

  /* ============================================================
   * Page: my record
   * ============================================================ */
  function renderMe(box) {
    var my = seq;
    box.appendChild(el("div", "ulx-page-loading", T("page.loading")));
    fetchData("self", null, function (d, code) {
      if (my !== seq) return;
      box.innerHTML = "";
      if (!d) { box.appendChild(el("div", "ulx-page-empty", errText(code, "me.empty"))); return; }

      var p = d.player || {};
      var cards = el("div", "ulx-cards");
      var mk = function (label, value, unit) {
        var c = el("div", "ulx-card");
        c.appendChild(el("span", "ulx-card-k", T(label)));
        var v = el("span", "ulx-card-v");
        v.appendChild(el("span", "ulx-card-num", value));
        if (unit) v.appendChild(el("span", "ulx-card-unit", T(unit)));
        c.appendChild(v);
        return c;
      };
      cards.appendChild(mk("me.total", fmtDur(d.totalSeconds || p.total_sec || 0)));
      cards.appendChild(mk("me.joins", String(p.total_join || 0), "unit.times"));
      cards.appendChild(mk("me.kills", String(p.total_kills || 0)));
      cards.appendChild(mk("me.deaths", String(p.total_deaths || 0)));
      cards.appendChild(mk("me.cmds", String(p.total_cmds || 0)));
      box.appendChild(cards);
      /* A cached reply is not live data and the user must be able to tell. */
      if (d.stale) box.appendChild(el("div", "ulx-page-stale", T("page.stale")));

      var meta = el("div", "ulx-meta");
      var mr = function (k, v) {
        var r = el("div", "ulx-meta-row");
        r.appendChild(el("span", "ulx-meta-k", T(k)));
        r.appendChild(el("span", "ulx-meta-v", v));
        return r;
      };
      meta.appendChild(mr("me.first", fmtTime(p.first_seen)));
      meta.appendChild(mr("me.last", fmtTime(p.last_seen)));
      box.appendChild(meta);

      var sess = arr(d.recentSessions);
      box.appendChild(el("div", "ulx-sec-title", T("me.sessions")));
      if (!sess.length) { box.appendChild(el("div", "ulx-page-empty", T("me.nosession"))); }
      else {
        var st = el("div", "ulx-tbl is-3col");
        sess.slice(0, VISIBLE_ROWS).forEach(function (s) {
          var row = el("div", "ulx-tbl-row");
          row.appendChild(el("span", "ulx-tbl-c is-time", fmtTime(s.joined_at)));
          row.appendChild(el("span", "ulx-tbl-c", s.seconds ? fmtDur(s.seconds) : T("value.empty")));
          row.appendChild(el("span", "ulx-tbl-c", s.map_join || T("value.empty")));
          st.appendChild(row);
        });
        box.appendChild(st);
      }

      var ev = arr(d.recentEvents);
      box.appendChild(el("div", "ulx-sec-title", T("me.events")));
      if (!ev.length) { box.appendChild(el("div", "ulx-page-empty", T("me.empty"))); }
      else {
        var et = el("div", "ulx-tbl is-3col");
        ev.slice(0, VISIBLE_ROWS).forEach(function (e) {
          var row = el("div", "ulx-tbl-row");
          row.appendChild(el("span", "ulx-tbl-c is-time", fmtTime(e.ts)));
          row.appendChild(el("span", "ulx-tbl-c is-name", e.evt || T("value.empty")));
          row.appendChild(el("span", "ulx-tbl-c", nz(e.actor_n) || nz(e.target_n) || T("value.empty")));
          et.appendChild(row);
        });
        box.appendChild(et);
      }
    });
  }


  /* ============================================================
   * Page: timeline, the core page of section 3.5
   *
   * Each row: time, actor, event, target and a short detail.
   * Four filters across the top: event, map, player and time.
   *
   * The player filter must carry the SteamID64 from the actor column,
   * never the nickname: the server query is WHERE actor = <SteamID64>.
   * Truncated rows use a load more button instead of virtualisation so they stay reachable.
   * Sort by timestamp on the client rather than trusting the server order.
   * Distinguish no permission from a failed fetch; a network error is not a permission error.
   * A language change keeps the current filters.
   * ============================================================ */
  var TL_STATE = { evt: "", map: "", actor: "", since: "", shown: 20 };
  /* Time buckets: the value is seconds back, 0 means all. */
  var TL_SINCE = [0, 3600, 86400, 604800];
  var TL_SINCE_KEY = ["tl.filter.all", "tl.since.h1", "tl.since.h24", "tl.since.d7"];

  function evtLabel(e) {
    var k = "evt." + String(e || "");
    var v = T(k);
    return v === k ? String(e || T("value.empty")) : v;
  }

  function detailBrief(d) {
    if (!d) return "";
    var s = String(d);
    if (s === "") return "";
    var o = null;
    try { o = JSON.parse(s); } catch (err) { return ""; }   /* Show nothing rather than raw JSON when parsing fails */
    if (!o || typeof o !== "object") return "";
    var parts = [];
    if (o.cmd) parts.push(o.cmd);
    if (o.text) parts.push(String(o.text).slice(0, 30));
    if (o.weapon) parts.push(o.weapon);
    if (o.kind) parts.push(o.kind);
    if (o.cause) parts.push(o.cause);
    if (o.from && o.to) parts.push(o.from + " -> " + o.to);
    if (o.session_sec) parts.push(fmtDur(o.session_sec));
    if (o.map) parts.push(o.map);
    return parts.join(" ").slice(0, 48);
  }

  function renderTimeline(box) {
    var my = seq;
    var bar = el("div", "ulx-tl-bar");
    var count = el("div", "ulx-tl-count");
    var listBox = el("div", "ulx-tbl-wrap");
    box.appendChild(bar);
    box.appendChild(count);
    box.appendChild(listBox);

    var lastEvents = [];

    function buildFilters(events) {
      bar.innerHTML = "";
      var mk = function (key, label, opts2) {
        var wrap = el("span", "ulx-tl-f");
        wrap.appendChild(el("span", "ulx-tl-fk", T(label)));
        var sel = document.createElement("select");
        sel.className = "ulx-tl-sel";
        sel.setAttribute("data-filter", key);
        var all = document.createElement("option");
        all.value = "";
        all.textContent = T("tl.filter.all");
        sel.appendChild(all);
        (opts2 || []).forEach(function (o) {
          var op = document.createElement("option");
          op.value = o.value;
          op.textContent = o.label;
          if (TL_STATE[key] === o.value) op.selected = true;
          sel.appendChild(op);
        });
        sel.addEventListener("change", function () { TL_STATE[key] = sel.value; TL_STATE.shown = 20; pull(); });
        wrap.appendChild(sel);
        bar.appendChild(wrap);
      };
      /* Event and map: the value is the raw column */
      var uniq = function (get, fmt) {
        var seen = {}, out = [];
        events.forEach(function (e) { var v = get(e); if (v && !seen[v]) { seen[v] = 1; out.push({ value: v, label: fmt ? fmt(v) : v }); } });
        out.sort(function (a, b) { return String(a.label) < String(b.label) ? -1 : 1; });
        return out;
      };
      mk("evt", "tl.filter.evt", uniq(function (e) { return e.evt; }, evtLabel));
      mk("map", "tl.filter.map", uniq(function (e) { return e.map; }));
      /* Player: value from actor, label from actor_n; the server queries the actor column */
      var pl = {}, plist = [];
      events.forEach(function (e) { if (e.actor && e.actor !== "NULL" && !pl[e.actor]) { pl[e.actor] = 1; plist.push({ value: e.actor, label: e.actor_n || e.actor }); } });
      plist.sort(function (a, b) { return String(a.label) < String(b.label) ? -1 : 1; });
      mk("actor", "tl.filter.actor", plist);
      /* Time: four fixed buckets */
      mk("since", "tl.filter.time", TL_SINCE.map(function (sec, i) { return { value: String(sec), label: T(TL_SINCE_KEY[i]) }; }));
    }

    function paint() {
      listBox.innerHTML = "";
      var ev = lastEvents;
      var capped = ev.length > TL_STATE.shown;
      count.textContent = T("tl.count") + ev.length + T("tl.count.post");
      if (ev.length >= 200) count.textContent += T("tl.capped");   /* Say so when the row limit is reached */
      if (!ev.length) { listBox.appendChild(el("div", "ulx-page-empty", T("tl.empty"))); return; }
      var table = el("div", "ulx-tbl is-tl");
      var head = el("div", "ulx-tbl-row is-head");
      ["tl.col.time", "tl.col.who", "tl.col.what", "tl.col.target"].forEach(function (k) {
        head.appendChild(el("span", "ulx-tbl-c", T(k)));
      });
      table.appendChild(head);
      ev.slice(0, TL_STATE.shown).forEach(function (e) {
        var row = el("div", "ulx-tbl-row");
        row.appendChild(el("span", "ulx-tbl-c is-time", fmtClock(e.ts)));
        row.appendChild(el("span", "ulx-tbl-c is-name", nz(e.actor_n) || T("value.empty")));
        row.appendChild(el("span", "ulx-tbl-c is-evt", evtLabel(e.evt)));
        var tgt = el("span", "ulx-tbl-c");
        if (nz(e.target_n)) tgt.appendChild(document.createTextNode(nz(e.target_n)));
        var brief = detailBrief(e.detail);
        if (brief) tgt.appendChild(el("em", "ulx-tl-brief", brief));
        row.appendChild(tgt);
        table.appendChild(row);
      });
      listBox.appendChild(table);
      if (capped) {
        var more = document.createElement("button");
        more.type = "button";
        more.className = "ulx-tbl-more";
        more.textContent = T("tl.more.pre") + (ev.length - TL_STATE.shown) + T("tl.more.post");
        more.addEventListener("click", function () { TL_STATE.shown += 20; paint(); });   /* Load more must be clickable */
        listBox.appendChild(more);
      }
    }

    function pull() {
      listBox.innerHTML = "";
      listBox.appendChild(el("div", "ulx-page-loading", T("page.loading")));
      var since = TL_STATE.since && Number(TL_STATE.since) ? Math.floor(Date.now() / 1000) - Number(TL_STATE.since) : 0;
      fetchData("timeline", { limit: 200, evt: TL_STATE.evt, map: TL_STATE.map, actor: TL_STATE.actor, since: since }, function (d, code) {
        if (my !== seq) return;
        if (!d) { listBox.innerHTML = ""; listBox.appendChild(el("div", "ulx-page-empty", errText(code, "tl.failed"))); return; }

        var ev = arr(d.events);
        /* Sort on the client rather than trusting the server order */
        ev.sort(function (a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); });
        lastEvents = ev;
        TL_STATE.shown = 20;
        buildFilters(ev);
        paint();
        if (d.stale) count.textContent += T("page.stale");   /* Mark stale data */
      });
    }
    pull();
  }

  /** Clock time, which starts every timeline row. */
  function fmtClock(ts) {
    if (!ts) return T("value.empty");
    var dt = new Date(Number(ts) * 1000);
    if (isNaN(dt.getTime())) return T("value.empty");
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(dt.getHours()) + ":" + p(dt.getMinutes()) + ":" + p(dt.getSeconds());
  }

  /* ============================================================
   * Page: online curve. Section 3.5 asks for an inline SVG polyline, no chart library.
   *
   * Three bucket sizes over three ranges.
   * Two lines, peak and average. With fewer than two points it draws markers, not a line.
   * ============================================================ */
  var CV_STATE = { hours: 24, bucket: 3600 };

  function renderCurve(box) {
    var my = seq;
    var bar = el("div", "ulx-tl-bar");
    var stat = el("div", "ulx-tl-count");
    var chartBox = el("div", "ulx-cv-box");
    box.appendChild(bar);
    box.appendChild(stat);
    box.appendChild(chartBox);

    function buildBar() {
      bar.innerHTML = "";
      var mk = function (key, label, pairs) {
        var wrap = el("span", "ulx-tl-f");
        wrap.appendChild(el("span", "ulx-tl-fk", T(label)));
        var sel = document.createElement("select");
        sel.className = "ulx-tl-sel";
        sel.setAttribute("data-cv", key);
        pairs.forEach(function (pr) {
          var o = document.createElement("option");
          o.value = String(pr[0]);
          o.textContent = T(pr[1]);
          if (String(CV_STATE[key]) === String(pr[0])) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener("change", function () { CV_STATE[key] = Number(sel.value); pull(); });
        wrap.appendChild(sel);
        bar.appendChild(wrap);
      };
      mk("hours", "cv.range", [[24, "cv.r24h"], [168, "cv.r7d"], [720, "cv.r30d"]]);
      mk("bucket", "cv.bucket", [[600, "cv.b10m"], [3600, "cv.b1h"], [86400, "cv.b1d"]]);
    }

    /* The path is built by hand; the panel is a fixed 780x425 so the size is known. */
    function draw(points) {
      /* More points than pixels renders as a solid brush: 720 points is 0.8px each.
         Bucket to one per pixel, max for the peak and mean for the average. */
      if (points.length > 640) {
        var step = Math.ceil(points.length / 640), dec = [];
        for (var bi = 0; bi < points.length; bi += step) {
          var sl = points.slice(bi, bi + step), pk = 0, av = 0;
          sl.forEach(function (q) { pk = Math.max(pk, Number(q.peak) || 0); av += Number(q.avg) || 0; });
          dec.push({ t: sl[0].t, peak: pk, avg: av / sl.length });
        }
        points = dec;
      }
      chartBox.innerHTML = "";
      if (!points.length) { chartBox.appendChild(el("div", "ulx-page-empty", T("cv.empty"))); return; }
      var W = 740, H = 300, PADL = 40, PADB = 24, PADT = 12, PADR = 10;
      var iw = W - PADL - PADR, ih = H - PADT - PADB;
      var maxV = 1;
      points.forEach(function (p) { maxV = Math.max(maxV, Number(p.peak) || 0, Number(p.avg) || 0); });
      /* The scale must divide by two or the middle gridline cannot be labelled: with
         an odd maximum the label and the line disagree. A floor of 2 avoids 1, 1, 0. */
      maxV = Math.max(2, Math.ceil(maxV / 2) * 2);
      var x = function (i) { return PADL + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw); };
      var y = function (v) { return PADT + ih - (Number(v) || 0) / maxV * ih; };
      var path = function (get) {
        var d = "";
        points.forEach(function (p, i) { d += (i ? " L " : "M ") + x(i).toFixed(1) + " " + y(get(p)).toFixed(1); });
        return d;
      };
      var NS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "ulx-cv");
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.setAttribute("width", "100%");
      svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
      var add = function (tag, attrs) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        svg.appendChild(e);
        return e;
      };
      /* Three horizontal gridlines with labels */
      for (var g = 0; g <= 2; g++) {
        var gy = PADT + (ih / 2) * g;
        add("line", { class: "ulx-cv-grid", x1: PADL, y1: gy, x2: W - PADR, y2: gy });
        var lab = add("text", { class: "ulx-cv-tick", x: PADL - 6, y: gy + 3, "text-anchor": "end" });
        lab.textContent = String(Math.round(maxV * (1 - g / 2)));   /* maxV is even, so the labels cannot repeat */
      }
      /* A single point produces a path holding only a moveto: no pixels are stroked and
         the length is zero. The live curve often has exactly one point, so draw markers. */
      if (points.length < 2) {
        add("circle", { class: "ulx-cv-pt is-peak", cx: x(0), cy: y(points[0].peak), r: 3.5 });
        add("circle", { class: "ulx-cv-pt is-avg", cx: x(0), cy: y(points[0].avg), r: 3 });
      }
      add("path", { class: "ulx-cv-line is-peak", d: path(function (p) { return p.peak; }) });
      add("path", { class: "ulx-cv-line is-avg", d: path(function (p) { return p.avg; }) });
      /* First and last time labels */
      var f = document.createElementNS(NS, "text");
      f.setAttribute("class", "ulx-cv-tick");
      f.setAttribute("x", PADL); f.setAttribute("y", H - 8);
      f.textContent = fmtTime(points[0].t);
      svg.appendChild(f);
      var l = document.createElementNS(NS, "text");
      l.setAttribute("class", "ulx-cv-tick");
      l.setAttribute("x", W - PADR); l.setAttribute("y", H - 8);
      l.setAttribute("text-anchor", "end");
      l.textContent = fmtTime(points[points.length - 1].t);
      svg.appendChild(l);
      chartBox.appendChild(svg);
      /* Legend */
      var lg = el("div", "ulx-cv-legend");
      var item = function (cls, key) {
        var w = el("span", "ulx-cv-lg");
        w.appendChild(el("i", "ulx-cv-dot " + cls));
        w.appendChild(el("span", null, T(key)));
        return w;
      };
      lg.appendChild(item("is-peak", "cv.legend.peak"));
      lg.appendChild(item("is-avg", "cv.legend.avg"));
      chartBox.appendChild(lg);
    }

    function pull() {
      chartBox.innerHTML = "";
      chartBox.appendChild(el("div", "ulx-page-loading", T("page.loading")));
      fetchData("curve", { hours: CV_STATE.hours, bucket: CV_STATE.bucket }, function (d, code) {
        if (my !== seq) return;
        if (!d) { chartBox.innerHTML = ""; chartBox.appendChild(el("div", "ulx-page-empty", errText(code, "cv.denied"))); return; }
        var pts = arr(d.points).filter(function (p) { return p && p.t != null; });
        var peak = 0, sum = 0;
        pts.forEach(function (p) { peak = Math.max(peak, Number(p.peak) || 0); sum += Number(p.avg) || 0; });
        stat.textContent = T("cv.peak") + " " + peak + "   " + T("cv.avg") + " " + (pts.length ? (sum / pts.length).toFixed(1) : "0");
        if (d.stale) stat.textContent += "  " + T("page.stale");
        /* The server reports a different bucket than requested; do not pretend otherwise */
        if (d.bucketServed && Number(d.bucketServed) !== CV_STATE.bucket) {
          stat.textContent += "  " + T("cv.bucketStale");
        }
        draw(pts);
      });
    }
    buildBar();
    pull();
  }
  RENDERERS.curve = renderCurve;

  /* ============================================================
   * Page: player detail, section 3.5
   *
   * First and last join, total time, join count, kill, death and command totals,
   * the last 50 events and a bar chart of session lengths.
   *
   * Three defects fixed after review:
   *   1. every player switch refetched the roster; it is cached and fetched once
   *   2. a switch race; pick() bumps the sequence so a slow reply cannot overwrite
   *   3. a module level id survived a page change, leaving the picker and the body disagreeing
   * ============================================================ */
  var PD_SID = null;
  var PD_EVENTS = 50;   /* Section 3.5 asks for 50 events here, not the list 20 */

  function renderPlayer(box) {
    var my = seq;
    var bar = el("div", "ulx-tl-bar");
    var body = el("div", "ulx-pd-body");
    var pickerPlayers = null;   /* picker cache: switching players must not refetch */
    var pickSeq = 0;            /* own sequence so a slow reply cannot overwrite a newer pick */
    box.appendChild(bar);
    box.appendChild(body);

    function pick(sid) {
      PD_SID = sid;
      pickSeq++;
      load();
    }

    function buildPicker(players) {
      bar.innerHTML = "";
      var wrap = el("span", "ulx-tl-f");
      wrap.appendChild(el("span", "ulx-tl-fk", T("pd.pick")));
      var sel = document.createElement("select");
      sel.className = "ulx-tl-sel";
      sel.setAttribute("data-pd", "picker");
      if (!players.length) {
        var o0 = document.createElement("option");
        o0.value = ""; o0.textContent = T("pd.none");
        sel.appendChild(o0);
      }
      players.forEach(function (p) {
        var o = document.createElement("option");
        o.value = p.sid;
        o.textContent = p.nick || p.sid;
        if (PD_SID === p.sid) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener("change", function () { pick(sel.value); });
      wrap.appendChild(sel);
      bar.appendChild(wrap);
    }

    /* Session bar chart, built by hand. A scale and per-bar labels, or the height is a guess. */
    function bars(sessions) {
      var list = sessions.slice(0, 12).reverse();   /* oldest first */
      if (!list.length) return el("div", "ulx-page-empty", T("me.nosession"));
      var W = 700, H = 110, PADL = 44, PADB = 16, gap = 6;
      var iw = W - PADL - 8;
      var bw = Math.max(6, (iw - gap * (list.length - 1)) / list.length);
      /* With one session the old formula drew a full width bar, so cap the width */
      bw = Math.min(bw, 64);
      var maxV = 1;
      list.forEach(function (s) { maxV = Math.max(maxV, Number(s.seconds) || 0); });
      var NS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "ulx-pd-bars");
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.setAttribute("width", "100%");
      var add = function (tag, attrs, text) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (text != null) e.textContent = text;
        svg.appendChild(e);
        return e;
      };
      /* Top and bottom rules plus a duration scale */
      add("line", { class: "ulx-cv-grid", x1: PADL, y1: 6, x2: W - 8, y2: 6 });
      add("line", { class: "ulx-cv-grid", x1: PADL, y1: H - PADB, x2: W - 8, y2: H - PADB });
      add("text", { class: "ulx-cv-tick", x: PADL - 6, y: 10, "text-anchor": "end" }, fmtDur(maxV));
      add("text", { class: "ulx-cv-tick", x: PADL - 6, y: H - PADB + 4, "text-anchor": "end" }, "0");
      list.forEach(function (s, i) {
        var v = Number(s.seconds) || 0;
        var h = Math.max(2, (v / maxV) * (H - PADB - 10));
        var bx = PADL + i * (bw + gap);
        add("rect", {
          class: "ulx-pd-bar", x: bx.toFixed(1), y: (H - PADB - h).toFixed(1),
          width: bw.toFixed(1), height: h.toFixed(1),
        });
        /* Label the duration under each bar unless it would smear */
        if (bw >= 22) {
          add("text", { class: "ulx-cv-tick", x: (bx + bw / 2).toFixed(1), y: H - 4, "text-anchor": "middle" }, fmtDur(v));
        }
      });
      return svg;
    }

    function load() {
      var myPick = pickSeq;
      body.innerHTML = "";
      body.appendChild(el("div", "ulx-page-loading", T("page.loading")));

      if (pickerPlayers) { showDetail(pickerPlayers, null); return; }
      /* The persisted player list, not the online list. Anyone who already left still
         has a row here, and their history is the reason this page exists. */
      fetchData("players", { limit: 200 }, function (od, code1) {
        if (my !== seq) return;
        /* players rows carry last_nick; online rows carry nick. Normalize both. */
        pickerPlayers = (od ? arr(od.players) : []).map(function (x) {
          return { sid: x.sid, nick: x.last_nick || x.nick || x.sid };
        });
        showDetail(pickerPlayers, code1);
      });
    }

    function showDetail(players, code1) {
      var myPick = pickSeq;
      buildPicker(players);
      if (!players.length && !PD_SID) {
        body.innerHTML = "";
        body.appendChild(el("div", "ulx-page-empty", errText(code1, "pd.denied")));
        return;
      }
      /* The stored id may be from a previous visit and no longer in the list, in which
         case the picker and the body disagree. Drop it and pick the first entry. */
      var exists = false;
      players.forEach(function (p) { if (p.sid === PD_SID) exists = true; });
      if (!exists) PD_SID = players.length ? players[0].sid : null;
      if (!PD_SID) { body.innerHTML = ""; body.appendChild(el("div", "ulx-page-empty", T("pd.none"))); return; }

      body.innerHTML = "";
      body.appendChild(el("div", "ulx-page-loading", T("page.loading")));
      fetchData("player", { sid: PD_SID }, function (d, code2) {
        if (my !== seq || myPick !== pickSeq) return;   /* page change or player change, drop it */
        body.innerHTML = "";
        if (!d) { body.appendChild(el("div", "ulx-page-empty", errText(code2, "pd.denied"))); return; }
        var p = d.player || {};
        if (!p.sid) { body.appendChild(el("div", "ulx-page-empty", T("pd.notfound"))); return; }

        var cards = el("div", "ulx-cards");
        var mk = function (label, value, unit) {
          var c = el("div", "ulx-card");
          c.appendChild(el("span", "ulx-card-k", T(label)));
          var v = el("span", "ulx-card-v");
          v.appendChild(el("span", "ulx-card-num", value));
          if (unit) v.appendChild(el("span", "ulx-card-unit", T(unit)));
          c.appendChild(v);
          return c;
        };
        cards.appendChild(mk("me.total", fmtDur(p.total_sec || 0)));
        cards.appendChild(mk("me.joins", String(p.total_join || 0), "unit.times"));
        cards.appendChild(mk("me.kills", String(p.total_kills || 0)));
        cards.appendChild(mk("me.deaths", String(p.total_deaths || 0)));
        cards.appendChild(mk("me.cmds", String(p.total_cmds || 0)));
        body.appendChild(cards);
        /* A cached reply is not live data and the user must be able to tell. */
        if (d.stale) body.appendChild(el("div", "ulx-page-stale", T("page.stale")));

        var meta = el("div", "ulx-meta");
        var mr = function (k, v) {
          var r = el("div", "ulx-meta-row");
          r.appendChild(el("span", "ulx-meta-k", T(k)));
          r.appendChild(el("span", "ulx-meta-v", v));
          return r;
        };
        meta.appendChild(mr("me.first", fmtTime(p.first_seen)));
        meta.appendChild(mr("me.last", fmtTime(p.last_seen)));
        body.appendChild(meta);

        body.appendChild(el("div", "ulx-sec-title", T("pd.sessions")));
        body.appendChild(bars(arr(d.recentSessions)));

        body.appendChild(el("div", "ulx-sec-title", T("pd.recent")));
        var ev = arr(d.recentEvents);
        if (!ev.length) { body.appendChild(el("div", "ulx-page-empty", T("me.empty"))); return; }
        var tb = el("div", "ulx-tbl is-tl is-pd");
        var head = el("div", "ulx-tbl-row is-head");
        ["tl.col.time", "tl.col.what", "tl.col.target"].forEach(function (k) {
          head.appendChild(el("span", "ulx-tbl-c", T(k)));
        });
        tb.appendChild(head);
        /* Section 3.5: the last 50 events */
        ev.slice(0, PD_EVENTS).forEach(function (e) {
          var row = el("div", "ulx-tbl-row");
          row.appendChild(el("span", "ulx-tbl-c is-time", fmtClock(e.ts)));
          row.appendChild(el("span", "ulx-tbl-c is-name", evtLabel(e.evt)));
          var tgt = el("span", "ulx-tbl-c");
          if (nz(e.target_n)) tgt.appendChild(document.createTextNode(nz(e.target_n)));
          var brief = detailBrief(e.detail);
          if (brief) tgt.appendChild(el("em", "ulx-tl-brief", brief));
          row.appendChild(tgt);
          tb.appendChild(row);
        });
        body.appendChild(tb);
      });
    }
    load();
  }
  RENDERERS.player = renderPlayer;

  RENDERERS.timeline = renderTimeline;
  RENDERERS.online = renderOnline;
  RENDERERS.me = renderMe;

  /** Unmount: clear timers, empty the DOM and restore the title bar. */
  function unmount() {
    if (tick) { clearInterval(tick); tick = null; }
    seq++;
    current = null;
    var box = document.getElementById("ulx-mainpanel-body");
    var title = document.getElementById("ulx-mainpanel-title");
    var sub = document.getElementById("ulx-mainpanel-sub");
    if (box) { box.innerHTML = ""; box.hidden = true; }
    if (title) title.hidden = false;
    if (sub) sub.hidden = false;
  }

  /** Page change: destroy the old DOM and mount the new one, one page at a time. */
  function show(id) {
    if (!id) { unmount(); return; }

    var box = document.getElementById("ulx-mainpanel-body");
    var title = document.getElementById("ulx-mainpanel-title");
    var sub = document.getElementById("ulx-mainpanel-sub");
    if (!box) return;

    if (tick) { clearInterval(tick); tick = null; }
    seq++;
    var my = seq;
    current = id;
    box.hidden = false;
    if (title) title.hidden = true;
    if (sub) sub.hidden = true;
    box.innerHTML = "";

    var fn = RENDERERS[id];
    if (fn) fn(box, { seq: my });
    else {
      console.warn("[ULX_PAGES] unknown page id:", id);
      box.appendChild(el("div", "ulx-page-empty", T("panel.empty")));
    }
  }

  /* Re-render the current page after a language change */
  if (window.ULX_TEXT && ULX_TEXT.onChange) {
    ULX_TEXT.onChange(function () { if (current) show(current); });
  }

  return {
    show: show,
    unmount: unmount,
    current: function () { return current; },
    register: function (id, fn) { RENDERERS[id] = fn; },
    visibleRows: function () { return VISIBLE_ROWS; }
  };
})();

/* ============================================================
 * Sub panel: navigation for the logs module.
 *
 * Sidebar button, then sub panel navigation, then main panel content.
 * ============================================================ */
(function () {
  if (!window.ULX_SUBPANEL) return;
  var NAV_ITEMS = [
    { id: "online", key: "logs.online" },
    { id: "timeline", key: "logs.timeline" },
    { id: "curve",  key: "logs.curve" },
    { id: "me",     key: "logs.me" },
    { id: "player", key: "pd.title" }
  ];
  var activeId = null;

  function paint(box) {
    box.innerHTML = "";
    NAV_ITEMS.forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ulx-nav-item" + (activeId === it.id ? " is-active" : "");
      b.setAttribute("data-page", it.id);
      b.textContent = ULX_TEXT ? ULX_TEXT.t(it.key) : it.key;
      b.addEventListener("click", function () { go(it.id); });
      box.appendChild(b);
    });
  }

  function go(id) {
    activeId = id;
    var box = document.getElementById("ulx-sp-body");
    if (box) paint(box);
    ULX_PAGES.show(id);
  }

  ULX_SUBPANEL.register("logs", function (box) {
    var keep = activeId || (ULX_PAGES.current && ULX_PAGES.current());
    if (!keep) keep = NAV_ITEMS[0].id;
    activeId = keep;
    paint(box);
    ULX_PAGES.show(keep);
  });

  /* Navigation labels follow a language change too */
  if (window.ULX_TEXT && ULX_TEXT.onChange) {
    ULX_TEXT.onChange(function () {
      var box = document.getElementById("ulx-sp-body");
      if (box && ULX_SUBPANEL.currentId && ULX_SUBPANEL.currentId() === "logs") paint(box);
    });
  }
})();
