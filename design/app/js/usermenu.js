/**
 * usermenu.js -- the user card drawer that expands upward.
 *
 * It pushes the sidebar up rather than overlaying it.
 *   The menu grows from the card top while the sidebar shortens, keeping MARGIN between all three.
 *
 *   Closed: sidebar height 405, bottom edge 445, menu height 0, card top 450.
 *   Open: sidebar height 405-H, menu at y 445-H with height H, card top still 450.
 *
 * Contents: profile on the left, settings on the right, and the current online time.
 */
var ULX_USERMENU = (function () {
  'use strict';

  var L, MARGIN, H, cardTop, cardBaseH, sideBaseH, baseReady = false;
  var open = false;
  var startedAt = 0, timer = null, provided = null, providedAt = 0;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /** Seconds to HH:MM:SS. */
  function fmt(sec) {
    if (sec < 0 || !isFinite(sec)) sec = 0;
    sec = Math.floor(sec);
    return pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec / 60) % 60) + ':' + pad(sec % 60);
  }

  function el(id) { return document.getElementById(id); }

  /**
   * The sidebar height at which its bottom edge sits exactly MARGIN above the card top.
   *
   * Do not derive this from the layout constants. The 1px canvas border affects the
   * sidebar and the card differently, so a constant based sum is off by one pixel.
   * Read getBoundingClientRect instead, measured once on the first toggle.
   */
  function ensureBase() {
    if (baseReady) return;
    var side = el('ulx-sidebar'), card = el('ulx-userpanel');
    if (!side || !card) return;
    var sr = side.getBoundingClientRect();
    var cr = card.getBoundingClientRect();
    if (!sr.height || !cr.height) return;

    /* Target for the collapsed state: card top exactly MARGIN below the sidebar bottom.
          Leave the sidebar height alone; anim.js writes it on its last frame and would
          overwrite the change. The card top has no such race. */
    var wantTop = sr.top + sr.height + MARGIN;    /* intended rendered top */
    var delta = wantTop - cr.top;                 /* measured offset, usually -1 for the border */
    cardTop = Math.round(L.userPanel.y + delta);
    sideBaseH = L.sidebar.h;
    baseReady = true;
  }
  /** Apply the open or closed state to the DOM. */
  function apply(isOpen) {
    var side = el('ulx-sidebar');
    var card = el('ulx-userpanel');
    if (!side || !card) return;
    ensureBase();

    /* The card bottom stays put and it grows upward, so top and height change together */
    var sBase = baseReady ? sideBaseH : L.sidebar.h;
    if (isOpen) {
      side.style.height = (sBase - H) + 'px';
      card.style.top    = (cardTop - H) + 'px';
      card.style.height = (cardBaseH + H) + 'px';
      card.classList.add('is-open');
      card.setAttribute('aria-expanded', 'true');
    } else {
      side.style.height = sBase + 'px';
      card.style.top    = cardTop + 'px';
      card.style.height = cardBaseH + 'px';
      card.classList.remove('is-open');
      card.setAttribute('aria-expanded', 'false');
    }
  }

  function toggle() { open = !open; apply(open); }
  function close() { if (open) { open = false; apply(false); } }

  /* ---- Online time ---- */
  function tickTime() {
    var t = el('ulx-online-time');
    if (!t) return;
    /* Add locally elapsed time to the value Lua supplied, or the clock freezes */
    var sec = (provided !== null)
      ? provided + (Date.now() - providedAt) / 1000
      : (Date.now() - startedAt) / 1000;
    t.textContent = fmt(sec);
  }

  function init() {
    var C = window.ULX_CONFIG;
    L = C.layout;
    MARGIN = L.userPanel.y - (L.sidebar.y + L.sidebar.h);   /* = 5 */
    H = L.userMenu.h;
    cardTop = L.userPanel.y;
    cardBaseH = L.userPanel.h;
    sideBaseH = L.sidebar.h;

    var side = el('ulx-sidebar');
    var card = el('ulx-userpanel');
    if (!side || !card) return;

    /* The drawer height comes from a CSS variable; the card is handle plus drawer */
    document.documentElement.style.setProperty('--user-expand-h', H + 'px');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-haspopup', 'true');
    card.setAttribute('aria-expanded', 'false');

    /* Icons */
    var ico = card.querySelectorAll('.ulx-um-ico');
    if (ico[0]) ico[0].innerHTML = (window.ULX_ICONS && ULX_ICONS.profile) || '';
    if (ico[1]) ico[1].innerHTML = (window.ULX_ICONS && ULX_ICONS.settings) || '';

    /* Card toggle */
    card.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) toggle(); }
      else if (e.key === 'Escape') close();
    });

    /* The two buttons close the drawer and hand the action to the caller */
    card.querySelectorAll('.ulx-um-btn').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var act = b.getAttribute('data-act');
        close();
        if (window.ULX_ON_USERMENU) ULX_ON_USERMENU(act);
      });
    });

    /* Click outside or press Escape to close */
    document.addEventListener('click', function (e) {
      if (!open) return;
      if (card.contains(e.target)) return;
      close();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

    /* Online time */
    startedAt = Date.now();
    tickTime();
    timer = setInterval(tickTime, 1000);

    /* Normalise the sidebar and card geometry once the animation settles, so the gap
          becomes exactly MARGIN. A timer rather than an anim.js callback, which fires at
          about 1.0s while the sidebar height is still being written. */
    setTimeout(function () { normalize(); }, 2000);
  }

  /** Called after the startup animation: normalise the collapsed geometry to exactly MARGIN. */
  function normalize() {
    baseReady = false;
    ensureBase();
    if (!open) apply(false);
  }

  return {
    init: init,
    normalize: normalize,
    toggle: toggle,
    close: close,
    isOpen: function () { return open; },
    /** Lua supplies the real seconds in GMod through ULX_USERMENU.setOnline. */
    setOnline: function (sec) { provided = sec; providedAt = Date.now(); tickTime(); },
    /** Set the displayed value directly, for debugging. */
    setText: function (s) { provided = null; providedAt = 0; var t = el('ulx-online-time'); if (t) t.textContent = s; }
  };
})();
