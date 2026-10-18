/**
 * data.js -- the runtime data entry point.
 *
 * Every piece of live data enters here, so one RunJavascript call from Lua is enough.
 *
 *   ULX_DATA.setPlayer({
 *     name:      "<player nick>",
 *     steamid:   "STEAM_0:1:453131245",
 *     steamid64: "76561198866528219",
 *     avatar:    "https://avatars.steamstatic.com/<hash>_full.jpg"
 *   });
 *   ULX_DATA.setServer({ name: "DarkRP", players: 12, maxPlayers: 32, map: "rp_downtown" });
 *   ULX_DATA.setPing(12);
 *
 * Data and copy are kept apart.
 * Elements that hold data carry data-t-ph, a placeholder filled once at init, so a
 * value written here is never overwritten by ULX_TEXT.setLang.
 */
var ULX_DATA = (function () {
  'use strict';

  var state = { player: null, server: null, ping: null };

  function el(id) { return document.getElementById(id); }

  /** New data changes text width, so the bottom bar divider midpoints must be recomputed
      or a real map name overlaps them. */
  function relayout() {
    if (window.ULX_INJECT && ULX_INJECT.layoutBottomBar) ULX_INJECT.layoutBottomBar();
  }

  /** Write text owned by live data and mark it so a placeholder never overwrites it. */
  function put(id, value, fallback) {
    var e = el(id);
    if (!e) return;
    /* Never write an empty string for a missing value. An empty string is worse than a
       placeholder: with the game closed the card went completely blank.
       Do nothing and leave the data-t-ph placeholder in place. */
    if (value === null || value === undefined || value === "") return;
    var v = String(value);
    e.textContent = v;
    if (value !== null && value !== undefined && value !== "") e.setAttribute('data-live', '1');
    else e.removeAttribute('data-live');
    relayout();
  }

  /** Player: nick, steamid and avatar. */
  function setPlayer(p) {
    state.player = p || null;
    if (!p) return;
    put('usr-val-1', p.name);
    put('usr-val-2', p.steamid);
    if (p.avatar) setAvatar(p.avatar);
  }

  /** Avatar: prefer an img element and fall back to the letter placeholder on error. */
  function setAvatar(url) {
    var box = el('ulx-avatar');
    if (!box || !url) return;
    var img = box.querySelector('img.ulx-avatar-img');
    if (!img) {
      img = document.createElement('img');
      img.className = 'ulx-avatar-img';
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      box.appendChild(img);
    }
    img.onload = function () { box.classList.add('has-img'); };
    img.onerror = function () { box.classList.remove('has-img'); };
    img.src = url;
  }

  /** Server: name, player counts and map. */
  function setServer(s) {
    state.server = s || null;
    if (!s) return;
    put('btm-srv-val', s.name);
    if (s.players !== undefined) {
      put('btm-ply-val', (s.maxPlayers ? s.players + '/' + s.maxPlayers : s.players));
    }
    put('btm-map-val', s.map);
  }

  function setPing(ms) {
    state.ping = ms;
    if (ms === null || ms === undefined) return;
    put('ulx-btm-ping', String(ms) + ' ms');
    var dot = el('ulx-ping-dot');
    if (dot) {
      dot.classList.remove('ping-good', 'ping-mid', 'ping-bad');
      dot.classList.add(ms < 60 ? 'ping-good' : (ms < 150 ? 'ping-mid' : 'ping-bad'));
    }
  }

  function setClock(text) { put('ulx-btm-date', text); }

  /** Online seconds. */
  function setOnline(sec) {
    /* Hand this to ULX_USERMENU, whose stopwatch rewrites the DOM every second. */
    if (window.ULX_USERMENU && ULX_USERMENU.setOnline) { ULX_USERMENU.setOnline(sec || 0); return; }
    var e = el('ulx-online-time');
    if (!e) return;
    var s = Math.max(0, Math.floor(sec || 0));
    var hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    e.textContent = pad(hh) + ':' + pad(mm) + ':' + pad(ss);
  }

  return {
    setPlayer: setPlayer,
    setAvatar: setAvatar,
    setServer: setServer,
    setPing: setPing,
    setClock: setClock,
    setOnline: setOnline,
    state: function () { return state; }
  };
})();
