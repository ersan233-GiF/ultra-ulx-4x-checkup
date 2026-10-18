/**
 * ULX_CONFIG -- the single global configuration object.
 *
 * Every tunable lives here. Changing a size, colour, string or duration means
 * editing this file only, never the HTML structure, the CSS rules or the JS logic.
 *
 * All coordinates are canvas local, with the top left corner at 0,0.
 * Anchor values come from the drawio SVG mxGeometry; derived values are computed by buildLayout().
 *
 * Injection order, performed by inject.js:
 *   1. coordinates become inline DOM styles
 *   2. colours become :root CSS variables
 *   3. fonts become :root CSS variables
 *   4. animations become :root CSS variables
 */

var ULX_CONFIG = (function () {
  'use strict';

  /* ==============================================================
   * 1. Panel
   * ============================================================== */
  var MARGIN  = 5;
  var CANVAS_W = 960;
  var CANVAS_H = 540;

  /* ==============================================================
   * 2. Anchors: width, height and arcSize come straight from drawio.
   *    Positions are derived by buildLayout().
   *    Corner radius formula: border-radius = min(w,h) * arcSize / 100.
   * ============================================================== */
  function arcRadius(w, h, arcSize) {
    return Math.min(w, h) * arcSize / 100;
  }
  var A = {
    topBar:       { w: 950, h: 30,  arc: 15 },
    sidebar:      { w: 165,           arc: 3  },
    mainPanelHdr: { w: 780, h: 30,  arc: 15 },
    userPanel:    { w: 165, h: 50,  arc: 9  },
    userMenu:     { h: 52, arc: 9 },   /* Drawer height: steamid row 16 + gap 4 + button row 22 + 5 top and bottom */
    subPanel:     { w: 180, arc: 1 },  /* Sub panel: slides in from the left and narrows the main panel */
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
      bottomBar:    { x: MARGIN, y: BB_Y, w: A.bottomBar.w, h: A.bottomBar.h, arc: arcRadius(A.bottomBar.w, A.bottomBar.h, A.bottomBar.arc) },
      /* Expands upward: its bottom sits one gap above the user card, and JS grows the height from 0. */
      userMenu:     { x: UP_X, y: UP_Y - MARGIN - A.userMenu.h, w: A.userPanel.w, h: A.userMenu.h, arc: arcRadius(A.userPanel.w, A.userMenu.h, A.userMenu.arc) },
      /* Sub panel: same x, y and height as the main panel; width 0 when collapsed. */
      subPanel:     { x: MP_X, y: MP_Y, w: A.subPanel.w, h: MP_H, arc: arcRadius(A.subPanel.w, MP_H, A.subPanel.arc) }
    };
  }

  /* ==============================================================
   * 3. Sidebar internals
   * ============================================================== */
  var sidebarInner = {
    search:         { w: 150, h: 20 },   /* Same width as a sidebar button, so they form one column */
    btn:            { w: 150, h: 25 },
    searchTop:      4,
    searchToBtnGap: 10,
    btnGap:         MARGIN
  };

  /* ==============================================================
   * 4. Colours. Defaults are the drawio originals; a theme swap replaces this object.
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
    /* Both are referenced by CSS: the empty-state hint colour and the filled-value colour. */
    searchHintColor:        '#818181',
    searchValueColor:       '#111111',
    /* Placeholder and typed text need separate colours, or the box looks empty when it is not. */    searchRadius:           6,            /* 999 = 胶囊（当前不用） */    title:              '#000000',
    text:               '#000000',
    textMuted:          '#818181',
    statusDot:          '#00ff00',
    /* Glyph colour shared by the three window controls.
       Only a light palette exists today and there is no setTheme entry point, so
       "follows the theme" currently means "edit this line and reload".
       Real theming needs themes:{light,dark} plus ULX_THEME.set(name) and a reinject. */
    ctrlGlyph:          '#ffffff',

    /* ---- Moved out of hardcoded CSS so a theme can replace them ---- */
    ctrlBack:           '#2da44e',
    ctrlHome:           '#bf8700',
    ctrlClose:          '#cf222e',
    /* Moved out of vars.css, where these four were hardcoded. */
    tipRing:            'rgba(0, 0, 0, .28)',   /* Tooltip outline, the only edge it has */
    pingGood:           '#2da44e',              /* Ping dot, low latency */
    pingMid:            '#bf8700',              /* Ping dot, moderate */
    pingBad:            '#cf222e',              /* Ping dot, high */
    cardHoverBg:        '#f2f6fd',
    cardOpenBg:         '#eef4fc',
    tipBg:              '#ffffff',   /* Light theme: white background */
    tipText:            '#000000',
    /* A white tooltip on a white bar has no edge, so it needs a border. */
    tipBorder:          'rgba(0, 0, 0, .16)',   /* Pairs with dark text */

    /* ---- P3 pages: online and my record ---- */
    pageLine:           'rgba(0, 0, 0, .08)',   /* Page header rule and table header underline */
    pageLineSoft:       'rgba(0, 0, 0, .05)',   /* Table row rule, lighter than the header */
    navActiveBg:        '#dae8fc',              /* Selected nav background, same tone as the desktop */
    navActiveFg:        '#000000',
    pageCardBg:         '#ffffff',
    focusRing:          'rgba(108, 142, 191, .5)',
    uiTintStrong:       'rgba(108, 142, 191, .22)',    shadowSoft:         'rgba(0, 0, 0, .28)',  };

  /* ==============================================================
   * 5. Type scale
   * ============================================================== */
  var font = {
    family: 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif',
    topbarTitle:    { size: 12, weight: 400 },
    mainpanelTitle: { size: 18, weight: 700 },
    mainpanelSub:   { size: 8,  weight: 400 },
    bottomBar:      { size: 8,  weight: 400 },
    userPanel:      { size: 10, weight: 400 },
    /* User card layout */
    userLayout: {      avatarGap:  7,       /* Gap between the avatar and the text block */
      nameSize:   10,      /* Matches the original: both lines at 10px, no hierarchy */
      idSize:     10,      /* Matches the original */
      lineGap:    2        /* Two handle lines: 11.5*2 + 2 = 25, centred in the 40px content box */
    },
    search:         { size: 11, weight: 400 },
    btnLabel:       { size: 12, weight: 400 },
    /* Font sizes that used to be hardcoded in CSS */
    avatarGlyph:    { size: 14, weight: 400 },
    tip:            { size: 11, weight: 400 },
    /* P3 steps: xs header and label, sm secondary, base body, num large figure, cardNum card figure, sec section title */
    pageXs:      { size: 9,  weight: 400 },
    pageSm:      { size: 10, weight: 400 },
    pageBase:    { size: 11, weight: 400 },
    pageNum:     { size: 22, weight: 700 },
    pageCardNum: { size: 15, weight: 700 },
    pageSec:     { size: 9,  weight: 600 },
    pageNav:     { size: 11, weight: 400 }
  };

  /* ==============================================================
   * 6. Animation
   * ============================================================== */
  var anim = {
    speed:           400,
    easing:          'cubic-bezier(0.22, 1, 0.36, 1)',
    searchDuration:  0.15,
    menuDuration:     0.22   /* Drawer expand duration in seconds, injected with searchDuration */,
    btnTotalSpan:    150,
    cssDuration:     0.3,
    /* P3 geometry and durations, likewise not hardcoded in CSS */
    page: {
      pad: 10, top: 34,            /* Content padding: top, and left and right */
      radiusCard: 6, radiusNav: 4,
      durFast: 0.12,
      gap2: 2, gap4: 4, gap6: 6, gap8: 8, gap10: 10, gap16: 16,
      navItemY: 6, navItemX: 10
    }
  };

  /* ==============================================================
   * 7. Sidebar buttons
   * ============================================================== */
  /* Sidebar buttons. Icons come from Lucide, inlined in js/icons.js; none are hand drawn. */
  var sidebarBtns = {
    items: [
      { id: 'items', label: '道具', icon: 'items' },
      { id: 'weapons', label: '武器', icon: 'weapons' },
      { id: 'maps', label: '地图', icon: 'maps' },
      { id: 'groups', label: '权限', icon: 'groups' },
      { id: 'bans', label: '封禁', icon: 'bans' },
      { id: 'commands', label: '命令', icon: 'commands' },
      { id: 'logs', label: '日志', icon: 'logs' }
    ],
    get count() { return sidebarBtns.items.length; },
    get stagger() {
      return anim.btnTotalSpan / sidebarBtns.count;
    }
  };

    /* ==============================================================
   * 9. Misc
   * ============================================================== */
  var misc = {
    version:       '3.0.0-alpha',  };

  /* ---- Assemble the final object ---- */
  var layout = buildLayout();

  return {
    canvas:       { w: CANVAS_W, h: CANVAS_H, margin: MARGIN },
    layout:       layout,
    sidebarInner: sidebarInner,
    color:        color,
    font:         font,
    anim:         anim,
    sidebarBtns:  sidebarBtns,    misc:         misc
  };

})();
