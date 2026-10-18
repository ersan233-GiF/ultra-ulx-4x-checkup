/* ============================================================
 * themes.js -- three theme palettes and the switcher.
 *
 * The three palettes come from the design notes, recalibrated to a current idiom:
 *   linear  the dark base, near black canvas with hairline layering
 *   apple   the light base, pure white canvas with a parchment surface
 *   claude  the cream base, warm canvas with a coral accent
 *
 * All three share the same token keys, so switching only swaps values.
 * ============================================================ */
window.ULX = window.ULX || {};

(function (U) {
  'use strict';

  var THEMES = {

    /* ---------- Linear dark, the default ----------
       近黑画布是这套语言的地基：不用纯黑，用 #010102；
       分层不靠阴影，靠「更亮的表面 + 发丝线」。 */
    linear: {
      label: 'Linear 深色',
      dark: true,
      'canvas':          '#010102',
      'surface-1':       '#0f1011',
      'surface-2':       '#141516',
      'surface-3':       '#18191a',
      'surface-hover':   '#191a1b',
      'hairline':        '#23252a',
      'hairline-strong': '#34343a',
      'hairline-soft':   '#1a1c1f',
      'ink':             '#f7f8f8',
      'ink-muted':       '#d0d6e0',
      'ink-subtle':      '#8a8f98',
      'ink-tertiary':    '#62666d',
      'accent':          '#5e6ad2',
      'accent-hover':    '#828fff',
      'accent-press':    '#4f5ab8',
      'accent-soft':     'rgba(94,106,210,.14)',
      'on-accent':       '#ffffff',
      'success':         '#4cb782',
      'warning':         '#f2c94c',
      'danger':          '#eb5757',
      'overlay':         'rgba(0,0,0,.6)',
      'shadow-color':    'rgba(0,0,0,.5)'
    },

    /* ---------- Apple light ---------- */
    apple: {
      label: 'Apple 白',
      dark: false,
      'canvas':          '#ffffff',
      'surface-1':       '#fbfbfd',
      'surface-2':       '#f5f5f7',
      'surface-3':       '#ececf0',
      'surface-hover':   '#f0f0f3',
      'hairline':        '#e3e3e6',
      'hairline-strong': '#d2d2d7',
      'hairline-soft':   '#f0f0f2',
      'ink':             '#1d1d1f',
      'ink-muted':       '#424245',
      'ink-subtle':      '#6e6e73',
      'ink-tertiary':    '#a1a1a6',
      'accent':          '#0066cc',
      'accent-hover':    '#0077ed',
      'accent-press':    '#004f9e',
      'accent-soft':     'rgba(0,102,204,.10)',
      'on-accent':       '#ffffff',
      'success':         '#34c759',
      'warning':         '#ff9500',
      'danger':          '#ff3b30',
      'overlay':         'rgba(0,0,0,.32)',
      'shadow-color':    'rgba(0,0,0,.12)'
    },

    /* ---------- Claude cream ---------- */
    claude: {
      label: 'Claude 奶油',
      dark: false,
      'canvas':          '#faf9f5',
      'surface-1':       '#f5f0e8',
      'surface-2':       '#efe9de',
      'surface-3':       '#e8e1d5',
      'surface-hover':   '#f0eae0',
      'hairline':        '#e6dfd8',
      'hairline-strong': '#d6cdc2',
      'hairline-soft':   '#efe9e1',
      'ink':             '#141413',
      'ink-muted':       '#3d3d3a',
      'ink-subtle':      '#6c6a64',
      'ink-tertiary':    '#a09b92',
      'accent':          '#cc785c',
      'accent-hover':    '#b8654a',
      'accent-press':    '#a9583e',
      'accent-soft':     'rgba(204,120,92,.12)',
      'on-accent':       '#ffffff',
      'success':         '#5db872',
      'warning':         '#d4a017',
      'danger':          '#c64545',
      'overlay':         'rgba(20,20,19,.4)',
      'shadow-color':    'rgba(60,50,40,.14)'
    }
  };

  U.themes = THEMES;

  var current = 'linear';

  var theme = {
    current: function () { return current; },
    list: function () { return Object.keys(THEMES); },

    /** Switch theme: rewrite CSS variables without rebuilding the DOM, so it is live. */
    set: function (name) {
      if (!THEMES[name]) return false;
      current = name;
      theme.apply();
      try { window.localStorage.setItem('ulx-theme', name); } catch (e) {}
      return true;
    },

    /** Write the palette and every token into :root. */
    apply: function () {
      var r = document.documentElement;
      var pal = THEMES[current];

      /* Palette */
      for (var k in pal) {
        if (!pal.hasOwnProperty(k) || k === 'label' || k === 'dark') continue;
        r.style.setProperty('--c-' + k, pal[k]);
      }
      r.setAttribute('data-theme', current);
      r.setAttribute('data-dark', pal.dark ? '1' : '0');

      /* Tokens, all computed by function */
      var t = U.t;
      for (var i = 0; i <= 9; i++) r.style.setProperty('--sp-' + i, t.space(i));
      ['none','xs','sm','md','lg','xl','xxl','pill'].forEach(function (n) {
        r.style.setProperty('--r-' + n, t.radius(n));
      });
      ['topbar-h','statusbar-h','sidebar-w','sidebar-w-collapsed','userbar-h',
       'nav-h','nav-icon','btn-h','btn-h-sm','input-h','row-h','avatar','hairline'].forEach(function (n) {
        r.style.setProperty('--sz-' + n, t.size(n));
      });
      Object.keys(U.raw.font).forEach(function (n) {
        var f = t.font(n);
        r.style.setProperty('--f-' + n + '-size', f.size + 'px');
        r.style.setProperty('--f-' + n + '-weight', f.weight);
        r.style.setProperty('--f-' + n + '-lh', f.lineHeight);
        r.style.setProperty('--f-' + n + '-ls', f.letterSpacing + 'px');
        r.style.setProperty('--f-' + n + '-family', f.family);
      });
      for (var s = 0; s < U.raw.shadow.length; s++) r.style.setProperty('--elev-' + s, t.shadow(s));
      Object.keys(U.raw.dur).forEach(function (n) { r.style.setProperty('--dur-' + n, t.dur(n)); });
      Object.keys(U.raw.ease).forEach(function (n) { r.style.setProperty('--ease-' + n, t.ease(n)); });

      r.style.setProperty('--scale', U.scale().toFixed(4));
      r.style.setProperty('--scale-text', U.scaleText().toFixed(4));
    },

    restore: function () {
      try {
        var saved = window.localStorage.getItem('ulx-theme');
        if (saved && THEMES[saved]) current = saved;
      } catch (e) {}
    }
  };

  U.theme = theme;
})(window.ULX);
