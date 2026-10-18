/**
 * ULX_CONFIG — 全局配置对象
 *
 * 所有可变参数集中于此。后期调尺寸/颜色/文案/动画均只改此文件，
 * 不动 HTML 结构、不动 CSS 规则、不动 JS 逻辑。
 *
 * 坐标全部使用 canvas-local 坐标系（左上角为 0,0）
 * 锚点值取自 drawio SVG mxGeometry，推导值由 buildLayout() 自动计算
 *
 * 注入流程（由 inject.js 执行）：
 *   1. 坐标 → DOM 内联 style 定位
 *   2. 颜色 → :root CSS 变量
 *   3. 字体 → :root CSS 变量
 *   4. 动画 → :root CSS 变量
 */

var ULX_CONFIG = (function () {
  'use strict';

  /* ==============================================================
   * 1. 面板全局
   * ============================================================== */
  var MARGIN  = 5;
  var CANVAS_W = 960;
  var CANVAS_H = 540;

  /* ==============================================================
   * 2. 锚点（宽/高/arcSize — 直接取自 drawio）
   *    位置坐标由 buildLayout() 推导
   *    圆角公式: CSS border-radius = min(w,h) × arcSize / 100
   * ============================================================== */
  function arcRadius(w, h, arcSize) {
    return Math.min(w, h) * arcSize / 100;
  }
  var A = {
    topBar:       { w: 950, h: 30,  arc: 15 },
    sidebar:      { w: 165,           arc: 3  },
    mainPanelHdr: { w: 780, h: 30,  arc: 15 },
    userPanel:    { w: 165, h: 50,  arc: 9  },
    bottomBar:    { w: 950, h: 30,  arc: 17 },
    mainPanel:    {                   arc: 1  }
  };

  function buildLayout() {
    var TB_X = MARGIN;
    var TB_Y = MARGIN;

    var SB_X = MARGIN;
    var SB_Y = TB_Y + A.topBar.h + MARGIN;

    var MPH_X = SB_X + A.sidebar.w + MARGIN;
    var MPH_Y = SB_Y;

    var MP_X = MPH_X;
    var MP_Y = MPH_Y + A.mainPanelHdr.h + MARGIN;

    var BB_Y = CANVAS_H - MARGIN - A.bottomBar.h;

    var UP_Y = BB_Y - MARGIN - A.userPanel.h;
    var UP_X = MARGIN;

    var SB_H = UP_Y - SB_Y - MARGIN;

    var MP_H = (CANVAS_H - MARGIN * 2 - A.bottomBar.h) - MP_Y;

    return {
      canvas:       { x: 0,    y: 0,    w: CANVAS_W,    h: CANVAS_H,    arc: arcRadius(CANVAS_W, CANVAS_H, 1)              },
      topBar:       { x: TB_X, y: TB_Y, w: A.topBar.w,  h: A.topBar.h,  arc: arcRadius(A.topBar.w, A.topBar.h, A.topBar.arc)    },
      sidebar:      { x: SB_X, y: SB_Y, w: A.sidebar.w, h: SB_H,        arc: arcRadius(A.sidebar.w, SB_H, A.sidebar.arc)   },
      mainPanelHdr: { x: MPH_X,y: MPH_Y,w: A.mainPanelHdr.w, h: A.mainPanelHdr.h, arc: arcRadius(A.mainPanelHdr.w, A.mainPanelHdr.h, A.mainPanelHdr.arc) },
      mainPanel:    { x: MP_X, y: MP_Y, w: A.mainPanelHdr.w, h: MP_H,    arc: arcRadius(A.mainPanelHdr.w, MP_H, A.mainPanel.arc) },
      userPanel:    { x: UP_X, y: UP_Y, w: A.userPanel.w, h: A.userPanel.h, arc: arcRadius(A.userPanel.w, A.userPanel.h, A.userPanel.arc) },
      bottomBar:    { x: MARGIN, y: BB_Y, w: A.bottomBar.w, h: A.bottomBar.h, arc: arcRadius(A.bottomBar.w, A.bottomBar.h, A.bottomBar.arc) }
    };
  }

  /* ==============================================================
   * 3. 侧栏内部元素
   * ============================================================== */
  var sidebarInner = {
    search:         { w: 120, h: 20 },
    btn:            { w: 150, h: 25 },
    searchTop:      4,
    searchToBtnGap: 10,
    btnGap:         MARGIN
  };

  /* ==============================================================
   * 4. 颜色（默认 drawio 原色，后期换主题替换此对象即可）
   * ============================================================== */
  var color = {
    canvasBg:           '#dae8fc',
    canvasBorder:       '#6c8ebf',
    topbarBg:           '#ffffff',
    topbarBorder:       '#000000',
    bottombarBg:        '#ffffff',
    bottombarBorder:    '#000000',
    sidebarBg:          '#ffffff',
    sidebarBorder:      '#000000',
    mainpanelBg:        '#ffffff',
    mainpanelBorder:    '#000000',
    mainpanelHdrBg:     '#ffffff',
    mainpanelHdrBorder: '#000000',
    userpanelBg:        '#ffffff',
    userpanelBorder:    '#000000',
    btnBg:              '#ffffff',
    btnBorder:          '#000000',
    btnText:            '#000000',
    searchBg:           '#ffffff',
    searchBorder:       '#000000',
    searchText:         '#818181',
    title:              '#000000',
    text:               '#000000',
    textMuted:          '#818181',
    statusDot:          '#00ff00',
    ctrlDot:            '#000000'
  };

  /* ==============================================================
   * 5. 字体规格
   * ============================================================== */
  var font = {
    family: 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif',
    topbarTitle:    { size: 12, weight: 400 },
    mainpanelTitle: { size: 18, weight: 700 },
    mainpanelSub:   { size: 8,  weight: 400 },
    bottomBar:      { size: 8,  weight: 400 },
    userPanel:      { size: 10, weight: 400 },
    search:         { size: 11, weight: 400 },
    btnLabel:       { size: 12, weight: 400 }
  };

  /* ==============================================================
   * 6. 动画参数
   * ============================================================== */
  var anim = {
    speed:           400,
    easing:          'cubic-bezier(0.22, 1, 0.36, 1)',
    searchDuration:  0.15,
    btnTotalSpan:    150,
    cssDuration:     0.3
  };

  /* ==============================================================
   * 7. 侧栏按钮
   * ============================================================== */
  var sidebarBtns = {
    count:  6,
    labels: ['', '', '', '', '', ''],
    get stagger() {
      return anim.btnTotalSpan / sidebarBtns.count;
    }
  };

  /* ==============================================================
   * 8. 文案（null = 占位，后续接 Lua 钩子替换）
   * ============================================================== */
  var text = {
    topbarTitle:       'Ultra Ulx',
    mainpanelTitle:    'ultra ulx',
    mainpanelSub:      '感谢您的使用',
    btmServerLabel:    '当前服务器:',
    btmServerVal:      'null',
    btmPlayersLabel:   '玩家数量:',
    btmPlayersVal:     'null',
    btmMapLabel:       '当前地图:',
    btmMapVal:         'null',
    btmPingVal:        'null/ms',
    btmDateVal:        '',
    btmDivider:        '|',
    userLine1:         '玩家名称:     null',
    userLine2:         'steamID:     null',
    searchPlaceholder: '搜索'
  };

  /* ==============================================================
   * 9. 杂项
   * ============================================================== */
  var misc = {
    version:       '3.0.0-alpha',
    animPlayedKey: 'ulx-animation-played'
  };

  /* ---- 构建最终对象 ---- */
  var layout = buildLayout();

  return {
    canvas:       { w: CANVAS_W, h: CANVAS_H, margin: MARGIN },
    layout:       layout,
    sidebarInner: sidebarInner,
    color:        color,
    font:         font,
    anim:         anim,
    sidebarBtns:  sidebarBtns,
    text:         text,
    misc:         misc
  };

})();
