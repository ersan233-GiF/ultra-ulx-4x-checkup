/**
 * inject.js -- configuration injector.
 *
 * Reads every parameter from ULX_CONFIG and injects it into:
 *   1. :root CSS variables for colour, font, radius and animation
 *   2. inline styles on DOM elements, for exact positioning
 *
 * This is the only bridge between CONFIG and the HTML and CSS.
 * Change CONFIG, call inject(), and the whole page follows.
 */

var ULX_INJECT = (function () {
  'use strict';

  var C = ULX_CONFIG;

  /* ==============================================================
   * 1. Inject CSS variables into :root
   * ============================================================== */
  function injectCSSVars() {
    /* Only variables CSS actually references through var(). The name has no -- prefix; set adds it. */
    var EXTRA = {
      '--search-hint': C.color.searchHintColor,
      '--search-value': C.color.searchValueColor,
      '--search-radius': (C.color.searchRadius >= 999 ? '999px' : C.color.searchRadius + 'px'),
      '--search-dur': (C.anim.searchDuration || 0.15) + 's',
      '--user-menu-dur': (C.anim.menuDuration || 0.22) + 's',
      '--user-avatar-gap': C.font.userLayout.avatarGap + 'px',
      '--user-name-size': C.font.userLayout.nameSize + 'px',
      '--user-id-size': C.font.userLayout.idSize + 'px',
      '--user-line-gap': C.font.userLayout.lineGap + 'px'
    };

    var root = document.documentElement;
    var set = function (name, value) {
      root.style.setProperty('--' + name, value);
    };
    for (var k in EXTRA) if (EXTRA.hasOwnProperty(k)) root.style.setProperty(k, EXTRA[k]);

    /* ---- Colours ---- */
    var clr = C.color;
    set('color-canvas-bg',        clr.canvasBg);
    set('color-canvas-border',    clr.canvasBorder);
    set('color-topbar-bg',        clr.topbarBg);
    set('color-topbar-border',    clr.topbarBorder);
    set('color-bottombar-bg',     clr.bottombarBg);
    set('color-bottombar-border', clr.bottombarBorder);
    set('color-sidebar-bg',       clr.sidebarBg);
    set('color-sidebar-border',   clr.sidebarBorder);
    set('color-mainpanel-bg',     clr.mainpanelBg);
    set('color-mainpanel-border', clr.mainpanelBorder);
    set('color-mainpanelhdr-bg',  clr.mainpanelHdrBg);
    set('color-mainpanelhdr-border', clr.mainpanelHdrBorder);
    set('color-userpanel-bg',     clr.userpanelBg);
    set('color-userpanel-border', clr.userpanelBorder);
    set('color-btn-bg',           clr.btnBg);
    set('color-btn-border',       clr.btnBorder);
    set('color-btn-text',         clr.btnText);
    set('color-search-bg',        clr.searchBg);
    set('color-search-border',    clr.searchBorder);
    set('color-search-text',      clr.searchText);
    set('color-title',            clr.title);
    set('color-text',             clr.text);
    set('color-text-muted',       clr.textMuted);
    set('color-status-dot',       clr.statusDot);
    set('color-ctrl-glyph',      clr.ctrlGlyph);
    set('color-tip-ring',   C.color.tipRing);
    set('color-ping-good',  C.color.pingGood);
    set('color-ping-mid',   C.color.pingMid);
    set('color-ping-bad',   C.color.pingBad);

    /* ---- Moved out of hardcoded CSS so a theme can replace them ---- */
    set('color-ctrl-back',        clr.ctrlBack);
    set('color-ctrl-home',        clr.ctrlHome);
    set('color-ctrl-close',       clr.ctrlClose);
    set('color-card-hover-bg',    clr.cardHoverBg);
    set('color-card-open-bg',     clr.cardOpenBg);
    set('color-tip-bg',           clr.tipBg);
    set('color-tip-text',         clr.tipText);
    set('color-tip-border',       clr.tipBorder);
    set('color-focus-ring',       clr.focusRing);    set('color-ui-tint-strong',   clr.uiTintStrong);
    /* ---- P3 pages ---- */
    set('color-page-line',      clr.pageLine);
    set('color-page-line-soft', clr.pageLineSoft);
    set('color-nav-active-bg',  clr.navActiveBg);
    set('color-nav-active-fg',  clr.navActiveFg);
    set('color-page-card-bg',   clr.pageCardBg);
    set('font-size-page-xs',      C.font.pageXs.size + 'px');
    set('font-size-page-sm',      C.font.pageSm.size + 'px');
    set('font-size-page-base',    C.font.pageBase.size + 'px');
    set('font-size-page-num',     C.font.pageNum.size + 'px');
    set('font-weight-page-num',   C.font.pageNum.weight);
    set('font-size-page-cardnum', C.font.pageCardNum.size + 'px');
    set('font-weight-page-cardnum', C.font.pageCardNum.weight);
    set('font-size-page-sec',     C.font.pageSec.size + 'px');
    set('font-weight-page-sec',   C.font.pageSec.weight);
    set('font-size-page-nav',     C.font.pageNav.size + 'px');
    set('radius-page-card',       C.anim.page.radiusCard + 'px');
    set('radius-page-nav',        C.anim.page.radiusNav + 'px');
    set('page-dur-fast',          C.anim.page.durFast + 's');
    set('space-page-pad',         C.anim.page.pad + 'px');
    set('page-body-top',          C.anim.page.top + 'px');
    /* Written out rather than built by concatenation: the checker cannot see a computed */
    set('space-gap2',  C.anim.page.gap2  + 'px');
    set('space-gap4',  C.anim.page.gap4  + 'px');
    set('space-gap6',  C.anim.page.gap6  + 'px');
    set('space-gap8',  C.anim.page.gap8  + 'px');
    set('space-gap10', C.anim.page.gap10 + 'px');
    set('space-gap16', C.anim.page.gap16 + 'px');
    set('space-nav-item-y',       C.anim.page.navItemY + 'px');
    set('space-nav-item-x',       C.anim.page.navItemX + 'px');

    set('font-size-avatar-glyph', C.font.avatarGlyph.size + 'px');
    set('font-size-tip',          C.font.tip.size + 'px');

    /* ---- Fonts ---- */
    set('font-family',            C.font.family);
    set('font-size-topbar-title', C.font.topbarTitle.size + 'px');
    set('font-weight-topbar-title', C.font.topbarTitle.weight);
    set('font-size-mainpanel-title', C.font.mainpanelTitle.size + 'px');
    set('font-weight-mainpanel-title', C.font.mainpanelTitle.weight);
    set('font-size-mainpanel-sub', C.font.mainpanelSub.size + 'px');
    set('font-weight-mainpanel-sub', C.font.mainpanelSub.weight);
    set('font-size-bottombar',    C.font.bottomBar.size + 'px');
    set('font-weight-bottombar',  C.font.bottomBar.weight);
    set('font-size-userpanel',    C.font.userPanel.size + 'px');
    set('font-weight-userpanel',  C.font.userPanel.weight);
    set('font-size-search',       C.font.search.size + 'px');
    set('font-weight-search',     C.font.search.weight);
    set('font-size-btn-label',    C.font.btnLabel.size + 'px');
    set('font-weight-btn-label',  C.font.btnLabel.weight);

    /* ---- Radii ---- */
    var L = C.layout;
    set('radius-canvas',       L.canvas.arc + 'px');
    set('radius-topbar',       L.topBar.arc   + 'px');
    set('radius-sidebar',      L.sidebar.arc  + 'px');
    set('radius-mainpanelhdr', L.mainPanelHdr.arc + 'px');
    set('radius-mainpanel',    L.mainPanel.arc + 'px');
    set('radius-userpanel',    L.userPanel.arc + 'px');
    set('radius-bottombar',    L.bottomBar.arc + 'px');

    /* ---- Animation ---- */
    set('anim-easing',       C.anim.easing);
    set('anim-duration',     C.anim.cssDuration + 's');

    /* ---- Spacing ---- */
    set('spacing-margin',    C.canvas.margin + 'px');
  }

  /* ==============================================================
   * 2. Absolute positioning for the fixed regions
   * ============================================================== */
  function injectLayout() {
    var L = C.layout;

    var regions = [
      { id: 'ulx-canvas',       data: L.canvas },
      { id: 'ulx-topbar',       data: L.topBar },
      { id: 'ulx-sidebar',      data: L.sidebar },
      { id: 'ulx-mainpanelhdr', data: L.mainPanelHdr },
      { id: 'ulx-mainpanel',    data: L.mainPanel },
      { id: 'ulx-userpanel',    data: L.userPanel },
      { id: 'ulx-bottombar',    data: L.bottomBar }
    ];

    for (var i = 0; i < regions.length; i++) {
      var el = document.getElementById(regions[i].id);
      if (!el) continue;
      var d = regions[i].data;
      el.style.left   = d.x + 'px';
      el.style.top    = d.y + 'px';
      el.style.width  = d.w + 'px';
      el.style.height = d.h + 'px';
    }

    /* Pocket base: below the bottom bar at y=535, as wide as the user card, filling the canvas edge. */
    var pocketFloor = document.getElementById('ulx-pocket-floor');
    if (pocketFloor) {
      pocketFloor.style.left   = L.userPanel.x + 'px';
      pocketFloor.style.top    = (L.bottomBar.y + L.bottomBar.h) + 'px';
      pocketFloor.style.width  = L.userPanel.w + 'px';
      pocketFloor.style.height = (C.canvas.h - (L.bottomBar.y + L.bottomBar.h)) + 'px';
    }
  }

  /* ==============================================================
   * 3. Sidebar buttons
   * ============================================================== */
  function injectSidebarBtns() {
    var sidebar  = document.getElementById('ulx-sidebar');
    var searchEl = document.getElementById('ulx-search');
    var btnList  = document.getElementById('ulx-btn-list');
    if (!sidebar || !btnList) return;

    var SI = C.sidebarInner;
    var SB = C.sidebarBtns;

    /* Search box positioning */
    if (searchEl) {
      /* Centre against the content width. The sidebar has a 1px border, so using the outer
         width is off by one. Sub-pixel rather than rounded: 163-150=13 does not divide, so
         rounding always leaves 7 on one side and 6 on the other. CEF positions sub-pixel. */
      var sbInner = C.layout.sidebar.w - 2;   /* minus 1px of border on each side */
      searchEl.style.left = ((sbInner - SI.search.w) / 2) + 'px';
      searchEl.style.top  = SI.searchTop + 'px';
      searchEl.style.width  = SI.search.w + 'px';
      searchEl.style.height = SI.search.h + 'px';
    }

    /* Gap from the search box bottom to the first button top */
    var searchBottom = SI.searchTop + SI.search.h + SI.searchToBtnGap;

    /* Clear and rebuild the button list */
    btnList.innerHTML = '';
    btnList.style.position = 'absolute';
    btnList.style.left = ((C.layout.sidebar.w - 2 - SI.btn.w) / 2) + 'px';   /* Same axis as the search box, centred sub-pixel */
    btnList.style.top = searchBottom + 'px';

    for (var i = 0; i < SB.count; i++) {
      var m = SB.items[i];
      var btn = document.createElement('div');
      btn.className = 'sidebar-btn';
      btn.style.width  = SI.btn.w + 'px';
      btn.style.height = SI.btn.h + 'px';
      btn.style.marginBottom = (i < SB.count - 1) ? SI.btnGap + 'px' : '0';
      btn.setAttribute('data-btn-index', i);
      btn.setAttribute('data-module', m.id);
      btn.setAttribute('data-label', m.label);

      /* Icon: inline Lucide SVG, 24 viewBox, stroke width 2, currentColor */
      var ico = document.createElement('span');
      ico.className = 'sidebar-btn-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML = (window.ULX_ICONS && ULX_ICONS[m.icon]) || '';
      btn.appendChild(ico);

      /* Label: absolutely centred in the whole item */
      var lab = document.createElement('span');
      lab.className = 'sidebar-btn-label';
      /* The label goes through the text layer so it follows a language change; the */
      lab.textContent = (window.ULX_TEXT ? ULX_TEXT.t('nav.' + m.id, m.label) : m.label);
      btn.appendChild(lab);

      /* The single source of truth for selection is .is-selected on the DOM; the sub panel
         only reads it and keeps no copy of its own, or a reinject leaves the panel open
         while every sidebar button looks unselected.

         btn must arrive as a parameter. Reading the loop variable directly inside the
         listener made all seven handlers share one variable, pointing at the last button,
         so every module opened the log panel. */
      btn.setAttribute('role', 'button');
      btn.setAttribute('tabindex', '0');
      btn.addEventListener('click', function () { activate(this); });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(this); }
      });
      btnList.appendChild(btn);
    }

    /* A rebuild empties the DOM, so restore the selection from selectedId and let the
       sub panel re-read the DOM. */
    if (selectedId) {
      var keep = btnList.querySelector('.sidebar-btn[data-module="' + selectedId + '"]');
      if (keep) keep.classList.add('is-selected');
    }
    if (window.ULX_SUBPANEL) ULX_SUBPANEL.sync();
  }

  /**
   * Toggle the selected state of one module.
   *
   * .is-selected on the DOM is the only source of truth and the sub panel reads it, so
   * no second copy of the state exists to go stale after a rebuild.
   *
   * btn must be a parameter. Reading the loop variable inside the listener makes all
   * seven handlers share one variable that ends up pointing at the last button,
   * so every module opens the log panel.
   */
  var selectedId = null;

  function activate(btn) {
    if (!btn) return;
    var list = document.getElementById('ulx-btn-list');
    var all = list ? list.querySelectorAll('.sidebar-btn') : [];
    var wasOn = btn.classList.contains('is-selected');
    for (var k = 0; k < all.length; k++) all[k].classList.remove('is-selected');
    if (!wasOn) btn.classList.add('is-selected');
    /* Keep the id only so a rebuild can restore the highlight;
       the DOM stays the only truth for what is rendered. */
    selectedId = wasOn ? null : btn.getAttribute('data-module');
    if (window.ULX_SUBPANEL) ULX_SUBPANEL.sync();
  }

  /* ==============================================================
   * Window controls: inject the icon, show a tooltip on hover.
   *
   * The three buttons, as decided by the owner:
   *   left, green, go back    middle, amber, home    right, red, close
   *
   * The hover delay lives in TIP_DELAY; CSS only handles the fade.
   * ============================================================== */
  var TIP_DELAY = 1000;   /* Owner request: one second, down from two */

  /* ==============================================================
   * Text layer: fill everything once and register for language changes.
   *
   * Two kinds of text:
   *   data-t elements, filled by ULX_TEXT.apply()
   *   imperative text such as the page title and the sidebar buttons, which JS builds
   *
   * Both must refresh after setLang or a language change only moves half the UI.
   * ============================================================== */
  function refreshTexts() {
    if (!window.ULX_TEXT) return;
    document.title = ULX_TEXT.t('app.title');
    ULX_TEXT.apply();

    var btns = document.querySelectorAll('#ulx-btn-list .sidebar-btn');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute('data-module');
      var span = btns[i].querySelector('.sidebar-btn-label');
      if (!span || !id) continue;
      var txt = ULX_TEXT.t('nav.' + id, span.textContent);
      span.textContent = txt;
      btns[i].setAttribute('data-label', txt);
    }

    var pg = document.getElementById('ulx-search');
    var input = pg ? pg.querySelector('input') : null;
    if (input) input.setAttribute('aria-label', ULX_TEXT.t('search.placeholder'));

    /* The sub panel empty state follows the language too. */
    if (window.ULX_SUBPANEL && ULX_SUBPANEL.render) ULX_SUBPANEL.render();

    /* Text width changes with the language, so the divider midpoints must be recomputed. */
    layoutBottomBar();
  }

  /* ==============================================================
   * Bottom bar dividers are computed at runtime, never hardcoded.
   *
   * The cells are fixed width with centred text, and a divider belongs at the midpoint
   * between the two neighbouring text rectangles. A hardcoded left only holds in one
   * language: in English the gaps came out 1.86 against 11.28 on one divider.
   *
   * Conversion: text left = CSS left + 1 for the canvas border + 0.9 centring in a 4px cell.
   * ============================================================== */
  function layoutBottomBar() {
    var order = ['btm-srv-lbl', 'btm-srv-val', 'btm-div-l1', 'btm-ply-lbl', 'btm-ply-val', 'btm-div-l2',
                 'btm-map-lbl', 'btm-map-val', 'btm-div-l3', 'btm-div-r1', 'ulx-btm-date', 'btm-div-r2', 'ulx-btm-ping'];
    var bb = document.getElementById('ulx-bottombar');
    if (!bb) return;
    var box = bb.getBoundingClientRect();
    /* CSS left = viewport x - bottom bar left edge - 1.9,
       where 1 is the canvas border and 0.9 centres the divider in its 4px cell. */
    var toLeft = function (viewportX) { return (viewportX - box.left - 1.9) + 'px'; };

    var divs = document.querySelectorAll('.btm-divider');
    for (var d = 0; d < divs.length; d++) {
      var div = divs[d];
      var id = div.id;

      /* Two dividers separate the left group from the right group rather than two pieces
         of text, and the gap around them is hundreds of pixels, so a midpoint is
         meaningless. They get a fixed inset from the adjacent group instead. */
      if (id === 'btm-div-l3') {
        var mv = textRect(document.getElementById('btm-map-val'));
        if (mv) div.style.left = toLeft(mv.right + 12);
        continue;
      }
      if (id === 'btm-div-r1') {
        var dt = textRect(document.getElementById('ulx-btm-date'));
        if (dt) div.style.left = toLeft(dt.left - 34);
        continue;
      }

      /* The other three sit between two pieces of text, at the midpoint of their rectangles */
      var idx = order.indexOf(id);
      if (idx <= 0 || idx >= order.length - 1) continue;
      var a = textRect(document.getElementById(order[idx - 1]));
      var b = textRect(document.getElementById(order[idx + 1]));
      if (!a || !b) continue;
      var mid = (a.right + b.left) / 2;
      /* When the gap is very narrow the midpoint sits hard against one side. */
      /* Clamp to at least 4px on each side, and fall back to the midpoint if it cannot. */
      var MIN = 4;
      var lo = a.right + MIN + 1, hi = b.left - MIN - 1.2;
      if (lo <= hi) { mid = Math.min(Math.max(mid, lo), hi); }
      div.style.left = toLeft(mid);
    }
  }

  /** Rectangle of the text itself, not of the cell: cells are fixed width and centred. */
  function textRect(el) {
    try {
      var r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    } catch (e) { return null; }
  }
  function initWinCtrl() {
    var box = document.getElementById('ulx-ctrl-dots');
    if (!box) return;
    var tipBox = document.getElementById('ulx-ctrl-tip');
    var dots = box.querySelectorAll('.ctrl-dot');
    for (var i = 0; i < dots.length; i++) {
      /* An IIFE captures dot; reading the loop variable would share it across handlers. */
      (function (dot) {
        var act = dot.getAttribute('data-act');
        var tip = dot.getAttribute('data-tip') || (window.ULX_TEXT ? ULX_TEXT.t('win.' + act) : '');
        var ico = dot.querySelector('.ctrl-ico');
        if (ico && window.ULX_ICONS) ico.innerHTML = ULX_ICONS[act] || '';

        /* Keyboard access needs a tabindex. With only focus and blur listeners the
           element stayed at -1, focus() did nothing and both listeners were dead code. */
        dot.setAttribute('role', 'button');
        dot.setAttribute('tabindex', '0');
        dot.setAttribute('aria-label', tip);

        var timer = null;
        function show(delay) {
          clearTimeout(timer);
          /* The delay filters accidental hover; keyboard focus is deliberate, so show at once. */
          var d = (delay === undefined) ? TIP_DELAY : delay;
          timer = setTimeout(function () {
            if (tipBox) { tipBox.textContent = tip; tipBox.classList.add('is-show'); }
          }, d);
        }
        function hide() {
          clearTimeout(timer);
          if (tipBox) tipBox.classList.remove('is-show');
        }

        /* Wrap the call. Passing show directly hands it the MouseEvent as its first
           argument, so delay is not undefined, setTimeout coerces the event to NaN and the */
        dot.addEventListener('mouseenter', function () { show(); });
        dot.addEventListener('mouseleave', hide);
        dot.addEventListener('focus', function () { show(0); });
        dot.addEventListener('blur', hide);
        dot.addEventListener('click', function () {
          hide();
          if (window.ULX_ON_WINCTRL) ULX_ON_WINCTRL(act);
        });
        dot.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.click(); }
        });
      })(dots[i]);
    }
  }


  /* ==============================================================
   * Search box: icon, clear button and state class.
   * ============================================================== */
  function initSearch() {
    var box = document.getElementById('ulx-search');
    if (!box) return;
    var input = box.querySelector('input');
    var ico   = box.querySelector('.ulx-search-ico');
    if (!input) return;

    if (ico) ico.innerHTML = (window.ULX_ICONS && ULX_ICONS.search) || '';
    var hintIco = box.querySelector('.uh-ico');
    if (hintIco) hintIco.innerHTML = (window.ULX_ICONS && ULX_ICONS.search) || '';

    /* Show the clear button only when there is content. A state class rather than
       :placeholder-shown, which does not reliably track a dynamic value in GMod CEF. */
    function sync() {
      box.classList.toggle('has-value', input.value.length > 0);
    }
    input.addEventListener('input', sync);
    input.addEventListener('change', sync);
    sync();

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && input.value) {
        e.preventDefault();
        input.value = '';
        sync();
      }
    });

  }
  /* ==============================================================
   * 4. Full injection, the initialisation entry point
   * ============================================================== */
  function inject() {
    injectCSSVars();
    injectLayout();
    injectSidebarBtns();
    initSearch();

    /* Label-free mode: hide the name and steamid labels and give the row to the data. */
    if (window.ULX_USERMENU) ULX_USERMENU.init();
    if (window.ULX_SUBPANEL) ULX_SUBPANEL.init();
    initWinCtrl();

    refreshTexts();

    /* Placeholders are filled once at init and must never move into refreshTexts,
       which setLang calls; doing so would wipe live data back to a placeholder. */
    if (window.ULX_TEXT) ULX_TEXT.applyPlaceholders();
    layoutBottomBar();
    if (window.ULX_TEXT) ULX_TEXT.onChange(refreshTexts);

    var up = document.getElementById('ulx-userpanel');  }

  /* ---- Public API ---- */
  return {
    inject: inject,
    injectCSSVars: injectCSSVars,
    injectLayout: injectLayout,
    injectSidebarBtns: injectSidebarBtns,
    initSearch: initSearch,
    activate: activate,
    initWinCtrl: initWinCtrl,
    layoutBottomBar: layoutBottomBar
  };

})();
