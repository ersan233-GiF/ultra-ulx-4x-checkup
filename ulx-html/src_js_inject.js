/**
 * inject.js — 配置注入器
 *
 * 从 ULX_CONFIG 读取所有参数，注入到：
 *   1. :root CSS 变量（颜色/字体/圆角/动画）
 *   2. DOM 元素内联 style（精确坐标定位）
 *
 * 这是 CONFIG 和 HTML/CSS 之间的唯一桥梁。
 * 改 CONFIG → 调用 inject() → 全页面联动更新。
 */

var ULX_INJECT = (function () {
  'use strict';

  var C = ULX_CONFIG;

  /* ==============================================================
   * 1. 注入 CSS 变量到 :root
   * ============================================================== */
  function injectCSSVars() {
    var root = document.documentElement;
    var set = function (name, value) {
      root.style.setProperty('--' + name, value);
    };

    /* ---- 颜色 ---- */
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
    set('color-ctrl-dot',         clr.ctrlDot);

    /* ---- 字体 ---- */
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

    /* ---- 圆角 ---- */
    var L = C.layout;
    set('radius-canvas',       L.canvas.arc + 'px');
    set('radius-topbar',       L.topBar.arc   + 'px');
    set('radius-sidebar',      L.sidebar.arc  + 'px');
    set('radius-mainpanelhdr', L.mainPanelHdr.arc + 'px');
    set('radius-mainpanel',    L.mainPanel.arc + 'px');
    set('radius-userpanel',    L.userPanel.arc + 'px');
    set('radius-bottombar',    L.bottomBar.arc + 'px');

    /* ---- 动画 ---- */
    set('anim-easing',       C.anim.easing);
    set('anim-duration',     C.anim.cssDuration + 's');

    /* ---- 边距 ---- */
    set('spacing-margin',    C.canvas.margin + 'px');
  }

  /* ==============================================================
   * 2. 注入 DOM 坐标（绝对定位）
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

    /* 口袋底板: 底栏下沿 (y=535), 与用户面板同宽, 填满画布底边 */
    var pocketFloor = document.getElementById('ulx-pocket-floor');
    if (pocketFloor) {
      pocketFloor.style.left   = L.userPanel.x + 'px';
      pocketFloor.style.top    = (L.bottomBar.y + L.bottomBar.h) + 'px';
      pocketFloor.style.width  = L.userPanel.w + 'px';
      pocketFloor.style.height = (C.canvas.h - (L.bottomBar.y + L.bottomBar.h)) + 'px';
    }
  }

  /* ==============================================================
   * 3. 注入侧栏按钮 DOM
   * ============================================================== */
  function injectSidebarBtns() {
    var sidebar  = document.getElementById('ulx-sidebar');
    var searchEl = document.getElementById('ulx-search');
    var btnList  = document.getElementById('ulx-btn-list');
    if (!sidebar || !btnList) return;

    var SI = C.sidebarInner;
    var SB = C.sidebarBtns;

    /* 搜索框定位 */
    if (searchEl) {
      searchEl.style.left = Math.floor((C.layout.sidebar.w - SI.search.w) / 2) + 'px';
      searchEl.style.top  = SI.searchTop + 'px';
      searchEl.style.width  = SI.search.w + 'px';
      searchEl.style.height = SI.search.h + 'px';
    }

    /* 搜索框底 → 第一个按钮顶的间距 */
    var searchBottom = SI.searchTop + SI.search.h + SI.searchToBtnGap;

    /* 清空并重建按钮列表 */
    btnList.innerHTML = '';
    btnList.style.position = 'absolute';
    btnList.style.left = Math.floor((C.layout.sidebar.w - SI.btn.w) / 2) + 'px';
    btnList.style.top = searchBottom + 'px';

    for (var i = 0; i < SB.count; i++) {
      var btn = document.createElement('div');
      btn.className = 'sidebar-btn';
      btn.style.width  = SI.btn.w + 'px';
      btn.style.height = SI.btn.h + 'px';
      btn.style.marginBottom = (i < SB.count - 1) ? SI.btnGap + 'px' : '0';
      btn.textContent = SB.labels[i] || '';
      btn.setAttribute('data-btn-index', i);
      btnList.appendChild(btn);
    }
  }

  /* ==============================================================
   * 4. 全量注入（初始化入口）
   * ============================================================== */
  function inject() {
    injectCSSVars();
    injectLayout();
    injectSidebarBtns();
  }

  /* ---- 公开 API ---- */
  return {
    inject: inject,
    injectCSSVars: injectCSSVars,
    injectLayout: injectLayout,
    injectSidebarBtns: injectSidebarBtns
  };

})();
