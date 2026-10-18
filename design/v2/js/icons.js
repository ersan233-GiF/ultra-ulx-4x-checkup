/* ============================================================
 * icons.js -- inline SVG icon set.
 *
 * Spec: 16x16 viewBox, 1.5 stroke, round caps and joins, currentColor.
 * Inlined rather than fetched: GMod CEF cannot rely on a CDN and a font is another file.
 * ============================================================ */
window.ULX = window.ULX || {};
window.ULX.icons = (function () {
  'use strict';

  function wrap(d, size) {
    var s = size || 16;
    return '<svg viewBox="0 0 16 16" width="' + s + '" height="' + s + '" fill="none" ' +
           'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ' +
           'aria-hidden="true" focusable="false">' + d + '</svg>';
  }

  var D = {
    /* Search */
    search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/>',
    /* Navigation */
    items:   '<path d="M8 1.8 14 5v6l-6 3.2L2 11V5z"/><path d="M2 5l6 3.2L14 5"/><path d="M8 8.2V14"/>',
    weapons: '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v3M8 10.5v3M2.5 8h3M10.5 8h3"/>',
    maps:    '<path d="M2 4.2 6 2.6l4 1.6 4-1.6v9.2l-4 1.6-4-1.6-4 1.6z"/><path d="M6 2.6v9.2M10 4.2v9.2"/>',
    groups:  '<path d="M8 1.8 13.5 4v4c0 3-2.3 5.3-5.5 6.2C4.8 13.3 2.5 11 2.5 8V4z"/><path d="M5.8 8l1.6 1.6L10.4 6.6"/>',
    bans:    '<circle cx="8" cy="8" r="5.8"/><path d="M4.1 4.1l7.8 7.8"/>',
    commands:'<rect x="2" y="3" width="12" height="10" rx="1.6"/><path d="M5 6.5l1.8 1.8L5 10.1M8.6 10.4h2.6"/>',
    logs:    '<path d="M4 2.4h6l2.4 2.4v8.8H4z"/><path d="M9.8 2.4V5h2.4"/><path d="M6 8h4M6 10.6h4"/>',
    /* User menu */
    settings:'<path d="M2 5h12M2 11h12"/><circle cx="6" cy="5" r="1.9" fill="var(--c-surface-2)"/><circle cx="10" cy="11" r="1.9" fill="var(--c-surface-2)"/>',
    profile: '<circle cx="8" cy="5.6" r="2.7"/><path d="M2.8 13.6c0-2.9 2.3-5.1 5.2-5.1s5.2 2.2 5.2 5.1"/>',
    logout:  '<path d="M9.5 2.5H4.2A1.7 1.7 0 0 0 2.5 4.2v7.6a1.7 1.7 0 0 0 1.7 1.7h5.3"/><path d="M11 11l2.5-3L11 5M13.5 8H6.5"/>',
    /* Window controls */
    winMin:  '<path d="M3 8h10"/>',
    winMax:  '<rect x="2.8" y="2.8" width="10.4" height="10.4" rx="1.4"/>',
    winClose:'<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>',
    /* Drag and arrow */
    grip:    '<circle cx="6" cy="4" r="1"/><circle cx="10" cy="4" r="1"/><circle cx="6" cy="8" r="1"/><circle cx="10" cy="8" r="1"/><circle cx="6" cy="12" r="1"/><circle cx="10" cy="12" r="1"/>',
    caret:   '<path d="M4 6.5 8 10.5l4-4"/>',
    /* Empty state */
    inbox:   '<path d="M2 9.4 4 3h8l2 6.4v3.2H2z"/><path d="M2 9.4h3.4l.8 1.6h3.6l.8-1.6H14"/>'
  };

  return {
    d: D,
    get: function (name, size) { return wrap(D[name] || '', size); }
  };
})();
