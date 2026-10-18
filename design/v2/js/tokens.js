/* ============================================================
 * tokens.js -- the Ultra ULX design token system.
 *
 * Every design value is a global function rather than a hardcoded constant.
 *
 *   ULX.t.space(2)          -> "8px"
 *   ULX.t.font('body')      -> { size:14, weight:400, lh:1.5, ls:0, ... }
 *   ULX.t.color('accent')   -> "#5e6ad2"
 *   ULX.t.alpha('accent',.1)-> "rgba(94,106,210,0.1)"
 *   ULX.t.radius('md')      -> "8px"
 *   ULX.t.shadow(2)         -> "0 1px 2px rgba(0,0,0,.3)"
 *   ULX.t.dur('fast')       -> "140ms"
 *
 * Each function reads the current viewport scale, so resizing drives the whole page.
 * Any function can be called from the console to read its current value.
 *
 * Reference points: Linear for the dark base, Apple HIG for restraint, Anthropic for type.
 * ============================================================ */
window.ULX = window.ULX || {};

(function (U) {
  'use strict';

  /* ---------- 1. Design baseline ---------- */
  var BASE = { w: 1440, h: 810 };   // Every token takes its nominal value at this viewport

  /* Layout scales linearly with the viewport; type scales sub-linearly so it stays legible. */
  /* The clamps exist because at 960x540 the body must stay at 12px or more and a nav item
     at 23px or more or they become hard to read and hard to hit, while at 1920x1080 the
     sidebar stops growing at 290px, since more width is only proportional scaling. */
  var LIMITS = { size: [0.72, 1.25], text: [0.86, 1.22] };

  U.base = BASE;

  U.viewport = function () {
    return { w: window.innerWidth || BASE.w, h: window.innerHeight || BASE.h };
  };

  /** Layout scale, linear with clamps. */
  U.scale = function () {
    var v = U.viewport();
    var s = Math.sqrt((v.w / BASE.w) * (v.h / BASE.h));   // Geometric mean, which tolerates an ultrawide aspect
    return Math.min(LIMITS.size[1], Math.max(LIMITS.size[0], s));
  };

  /** Type scale, sub-linear with clamps. */
  U.scaleText = function () {
    var s = Math.pow(U.scale(), 0.72);
    return Math.min(LIMITS.text[1], Math.max(LIMITS.text[0], s));
  };

  /* ---------- 2. Raw scales, nominal px and ratios ---------- */
  var RAW = {
    /* Spacing in multiples of four, the same family Linear uses */
    space: [0, 4, 8, 12, 16, 24, 32, 48, 64, 96],

    /* Radii */
    radius: { none: 0, xs: 4, sm: 6, md: 8, lg: 12, xl: 16, xxl: 24, pill: 9999 },

    /* Size, weight, line height and tracking; the negative tracking follows Linear */
    font: {
      'display': { size: 30, weight: 600, lh: 1.15, ls: -0.9,  family: 'display' },
      'title':   { size: 22, weight: 600, lh: 1.20, ls: -0.5,  family: 'display' },
      'heading': { size: 16, weight: 600, lh: 1.30, ls: -0.2,  family: 'display' },
      'body':    { size: 14, weight: 400, lh: 1.55, ls: -0.05, family: 'text' },
      'body-sm': { size: 13, weight: 400, lh: 1.50, ls: 0,     family: 'text' },
      'caption': { size: 12, weight: 400, lh: 1.40, ls: 0,     family: 'text' },
      'button':  { size: 13, weight: 500, lh: 1.20, ls: 0,     family: 'text' },
      'eyebrow': { size: 11, weight: 500, lh: 1.30, ls: 0.5,   family: 'text' },
      'mono':    { size: 12, weight: 400, lh: 1.50, ls: 0,     family: 'mono' }
    },

    /* One family for display and text, separated by weight alone */
    family: {
      display: '"Inter", "SF Pro Display", -apple-system, system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
      text:    '"Inter", "SF Pro Text", -apple-system, system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
      mono:    '"JetBrains Mono", "SF Mono", ui-monospace, Consolas, monospace'
    },

    /* Component skeleton sizes */
    size: {
      'topbar-h': 48,
      'statusbar-h': 28,
      'sidebar-w': 232,
      'sidebar-w-collapsed': 52,
      'userbar-h': 56,
      'nav-h': 32,
      'nav-icon': 15,
      'btn-h': 32,
      'btn-h-sm': 26,
      'input-h': 32,
      'row-h': 38,
      'avatar': 28,
      'hairline': 1
    },

    /* On a dark theme, layering comes from lighter surfaces and hairlines, so shadows stay */
    shadow: [
      'none',
      '0 1px 2px rgba(0,0,0,.35)',
      '0 4px 12px rgba(0,0,0,.45)',
      '0 12px 32px rgba(0,0,0,.55)',
      '0 24px 56px rgba(0,0,0,.65)'
    ],

    /* Motion */
    dur: { instant: 80, micro: 110, fast: 150, normal: 240, slow: 380 },
    ease: {
      standard:   'cubic-bezier(.4,0,.2,1)',
      decelerate: 'cubic-bezier(0,0,.2,1)',
      accelerate: 'cubic-bezier(.4,0,1,1)',
      spring:     'cubic-bezier(.34,1.4,.64,1)'
    }
  };

  U.raw = RAW;

  /* ---------- 3. Token functions, all computed from the current scale ---------- */
  var t = {};

  /** Spacing: space(2) is the second step. */
  t.space = function (n) { return px(RAW.space[n] * U.scale()); };

  /** Radius. */
  t.radius = function (name) {
    var v = RAW.radius[name];
    if (v === undefined) v = name;
    return v >= 9999 ? '9999px' : px(v * U.scale());
  };

  /** Font: a name alone returns the object, name and property returns one value. */
  t.font = function (name, prop) {
    var f = RAW.font[name];
    if (!f) return null;
    var k = U.scaleText();
    var out = {
      size: Math.round(f.size * k),
      weight: f.weight,
      lineHeight: f.lh,
      letterSpacing: round(f.ls * k),
      family: RAW.family[f.family]
    };
    return prop ? out[prop] : out;
  };

  /** CSS shorthand for a family. */
  t.fontCss = function (name) {
    var f = t.font(name);
    return f.weight + ' ' + f.size + 'px/' + f.lineHeight + ' ' + f.family;
  };

  /** Component size. */
  t.size = function (name) {
    var v = RAW.size[name];
    if (v === undefined) return null;
    return v <= 1 ? v + 'px' : px(v * U.scale());   // A hairline does not scale
  };

  /** Colour, with the palette supplied by themes.js. */
  t.color = function (name, theme) {
    var pal = U.themes && U.themes[theme || U.theme.current()];
    if (!pal) return '#000';
    return pal[name] !== undefined ? pal[name] : name;
  };

  /** A translucent variant of a palette colour. */
  t.alpha = function (name, a, theme) {
    var hex = t.color(name, theme);
    var rgb = hexToRgb(hex);
    if (!rgb) return hex;
    return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + a + ')';
  };

  /** Interpolate two colours, used to derive hover and disabled states. */
  t.mix = function (a, b, k) {
    var ca = hexToRgb(t.color(a)), cb = hexToRgb(t.color(b));
    if (!ca || !cb) return t.color(a);
    var f = function (x, y) { return Math.round(x + (y - x) * k); };
    return 'rgb(' + f(ca.r, cb.r) + ',' + f(ca.g, cb.g) + ',' + f(ca.b, cb.b) + ')';
  };

  /** Shadow. */
  t.shadow = function (level) { return RAW.shadow[level] || RAW.shadow[0]; };

  /** Motion. */
  t.dur = function (name) { return (RAW.dur[name] || 0) + 'ms'; };
  t.ease = function (name) { return RAW.ease[name] || RAW.ease.standard; };

  /** Transition shorthand over a list of properties. */
  t.trans = function (props, d, e) {
    var arr = [];
    for (var i = 0; i < props.length; i++) {
      arr.push(props[i] + ' ' + t.dur(d || 'fast') + ' ' + t.ease(e || 'standard'));
    }
    return arr.join(', ');
  };

  U.t = t;

  /* ---------- 4. Helpers ---------- */
  function round(v) { return Math.round(v * 100) / 100; }

  /* Round every pixel value: a half pixel border or glyph gets antialiased into a smear. */
  function px(v) {
    var r = Math.round(v);
    if (r === 0 && v > 0) r = 1;
    return r + 'px';
  }
  function hexToRgb(hex) {
    if (!hex || hex[0] !== '#') return null;
    var h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  U.hexToRgb = hexToRgb;
})(window.ULX);
