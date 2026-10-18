/**
 * main.js -- startup controller.
 *
 * Order:
 *   1. inject.js injects CSS variables, DOM positions and the sidebar buttons
 *   2. read sessionStorage to decide whether to replay the animation
 *   3. first load runs the animation
 *   4. later loads render directly
 *   5. write the live date into the bottom bar
 */

(function () {
  'use strict';

  var C = ULX_CONFIG;

  /* ==============================================================
   * 1. Injection
   * ============================================================== */
  ULX_INJECT.inject();

  /* ==============================================================
   * 2. Live date
   * ============================================================== */
  function updateDate() {
    var el = document.getElementById('ulx-btm-date');
    if (!el) return;
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    el.textContent = y + '-' + m + '-' + d;
  }
  updateDate();

  /* ==============================================================
   * 3. Startup animation; every reload is a new session, so it always plays
   * ============================================================== */

  /* ==============================================================
   * Watchdog: land the UI in its visible end state even if rAF never runs.
   *
   * anim.js slides the panels in frame by frame. When rAF never fires, which happens
   * on a hidden page, under throttling, or on a busy process, the failure mode is a
   * panel stuck off screen and a hidden user card: a blank blue UI and no error.
   *
   * Do not reuse anim.js clearTransforms here. It sets visibility hidden, which is the
   * animation start state, and using it as a fallback leaves both panels invisible.
   * Each panel needs its own end state.
   * ============================================================== */
  function forceFinish() {
    var C = window.ULX_CONFIG; if (!C) return;
    var L = C.layout;
    var g = function (id) { return document.getElementById(id); };
    ['ulx-topbar', 'ulx-bottombar', 'ulx-sidebar', 'ulx-mainpanel', 'ulx-mainpanelhdr', 'ulx-userpanel', 'ulx-search']
      .forEach(function (id) { var e = g(id); if (e) e.style.transform = ''; });
    var hdr = g('ulx-mainpanelhdr'), up = g('ulx-userpanel');
    if (hdr) hdr.style.visibility = 'visible';   /* The end state is visible, not hidden */
    if (up) up.style.visibility = 'visible';
    var sb = g('ulx-sidebar'); if (sb) sb.style.height = L.sidebar.h + 'px';
    var mp = g('ulx-mainpanel');
    if (mp) { mp.style.height = L.mainPanel.h + 'px'; mp.style.top = L.mainPanel.y + 'px'; }
    var se = g('ulx-search'); if (se) se.style.transform = 'translateY(0)';
    var btns = document.querySelectorAll('#ulx-btn-list .sidebar-btn');
    for (var i = 0; i < btns.length; i++) btns[i].style.transform = 'translateX(0)';
    var t1 = g('ulx-mainpanel-title'), t2 = g('ulx-mainpanel-sub');
    if (t1) t1.style.opacity = '1';
    if (t2) t2.style.opacity = '1';
    document.documentElement.classList.remove('ulx-anim-init');
    if (window.ULX_USERMENU && ULX_USERMENU.normalize) ULX_USERMENU.normalize();
  }

  var animFinished = false;
  /* Force the end state after 3s. The animation takes 1.4s, so this leaves margin.
        With the page hidden rAF never fires and the buttons stay at left=-154 forever. */
  setTimeout(function () { if (!animFinished) forceFinish(); }, 3000);

  /* Wrapped so the watchdog is registered even when play() throws.
        With rAF fully disabled the whole UI stays off screen, silently. */
  try {
    ULX_ANIM.play(function () {
      animFinished = true;
      /* This callback fires at about 1.0s while anim.js writes its last frame at
            about 1.4s, so both releasing the initial state and normalising the geometry
            must wait. Releasing early lets the sidebar height transition take effect
            while anim.js still writes frames, lagging the sidebar and crushing the gap. */
      setTimeout(function () {
        document.documentElement.classList.remove('ulx-anim-init');
        if (window.ULX_USERMENU && ULX_USERMENU.normalize) ULX_USERMENU.normalize();
      }, 600);
    });
  } catch (e) {
    if (window.console) console.error("[ULX] animation failed to start, forcing the end state:", e);
    forceFinish();
  }


  /* ==============================================================
   * Default implementation of the window control hooks.
   *
   * Lua can replace window.ULX_ON_WINCTRL to do the real work, such as closing the
   * panel. Until it does, the front end still needs sensible behaviour: a button with
   * a pointer cursor, a hover state and a press animation looks alive, and doing
   * nothing when clicked is fake life.
   *
   *   ULX_ON_WINCTRL(act)   act is back, home or close
   *   ULX_CLOSE()           provided by Lua, closes the panel for real
   * ============================================================== */
  if (!window.ULX_ON_WINCTRL) {
    window.ULX_ON_WINCTRL = function (act) {
      if (act === 'close') {
        if (window.ULX_CLOSE) ULX_CLOSE();
      } else if (act === 'home' || act === 'back') {
        if (window.ULX_SUBPANEL) ULX_SUBPANEL.select(null);
      }
    };
  }
})();
