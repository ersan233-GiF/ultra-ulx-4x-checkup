/**
 * subpanel.js -- the sub panel, implemented as a real drawer.
 *
 * The outer #ulx-subpanel-clip is a clipping box whose width goes from 0 to W.
 * The inner #ulx-subpanel keeps width W and translates from -100% to 0.
 * Both transition together, so the panel slides out from the left edge instead of stretching.
 *
 * Animating width alone squeezes the content every frame, which reads as expanding rather
 *
 * The main panel shifts right and narrows by the same amount, so the total is conserved.
 */
var ULX_SUBPANEL = (function () {
  'use strict';

  var W = 180, GAP = 5, X0 = 0, Y0 = 0, H0 = 0, MAIN_W = 0;
  var open = false, currentId = null;

  function el(id) { return document.getElementById(id); }

  function apply(isOpen) {
    var clip = el('ulx-subpanel-clip'), mp = el('ulx-mainpanel'), sp = el('ulx-subpanel');
    if (!clip || !mp || !sp) return;
    if (isOpen) {
      clip.style.width = W + 'px';
      clip.style.opacity = '1';
      clip.setAttribute('aria-hidden', 'false');
      sp.style.transform = 'translateX(0)';
      mp.style.left = (X0 + W + GAP) + 'px';
      mp.style.width = (MAIN_W - W - GAP) + 'px';
    } else {
      clip.style.width = '0px';
      clip.style.opacity = '0';
      clip.setAttribute('aria-hidden', 'true');
      sp.style.transform = 'translateX(-100%)';
      mp.style.left = X0 + 'px';
      mp.style.width = MAIN_W + 'px';
    }
  }

  /** Read the selection from the DOM and sync, keeping no state of its own. */
  /** Module renderers. A module without one shows an empty state, never a blank panel. */
  var RENDERERS = {};

  function render() {
    var box = document.getElementById('ulx-sp-body');
    if (!box) return;
    box.innerHTML = '';
    /* Changing module or collapsing must unmount the main panel page, or it keeps the
       previous page while the title bar is hidden, leaving a blank strip at the top. */
    if (!currentId) { if (window.ULX_PAGES) ULX_PAGES.unmount(); return; }
    var fn = RENDERERS[currentId];
    if (fn) { fn(box); return; }
    if (window.ULX_PAGES) ULX_PAGES.unmount();   /* This module has no main panel page */
    var em = document.createElement('div');
    em.className = 'ulx-sp-empty';
    em.textContent = window.ULX_TEXT ? ULX_TEXT.t('panel.empty') : '';
    box.appendChild(em);
  }

  /** Register a content renderer for one module. */
  function register(id, fn) { RENDERERS[id] = fn; }

  function sync() {
    var sel = document.querySelector('#ulx-btn-list .sidebar-btn.is-selected');
    currentId = sel ? sel.getAttribute('data-module') : null;
    var shouldOpen = !!currentId;
    if (shouldOpen !== open) { open = shouldOpen; apply(open); }
    render();
  }

  function select(id) {
    var all = document.querySelectorAll('#ulx-btn-list .sidebar-btn');
    for (var k = 0; k < all.length; k++) {
      all[k].classList.toggle('is-selected', !!id && all[k].getAttribute('data-module') === id);
    }
    sync();
  }

  function close() { select(null); }

  function init() {
    var C = window.ULX_CONFIG, L = C.layout;
    if (L.subPanel && L.subPanel.w) W = L.subPanel.w;
    X0 = L.mainPanel.x;
    Y0 = L.mainPanel.y;
    H0 = L.mainPanel.h;
    MAIN_W = L.mainPanel.w;
    GAP = L.userPanel.y - (L.sidebar.y + L.sidebar.h);

    var clip = el('ulx-subpanel-clip'), sp = el('ulx-subpanel');
    if (!clip || !sp) return;

    /* Clipping box: pinned to the left edge, growing from zero width */
    clip.style.position = 'absolute';
    clip.style.left = X0 + 'px';
    clip.style.top = Y0 + 'px';
    clip.style.height = H0 + 'px';
    clip.style.width = '0px';
    clip.style.overflow = 'hidden';

    /* Inner panel: fixed width W, translated as a whole */
    sp.style.position = 'absolute';
    sp.style.left = '0';
    sp.style.top = '0';
    sp.style.height = '100%';
    sp.style.width = W + 'px';
    sp.style.transform = 'translateX(-100%)';

    apply(false);
  }

  return {
    init: init,
    sync: sync,
    render: render,
    register: register,
    select: select,
    close: close,
    isOpen: function () { return open; },
    currentId: function () { return currentId; },
    width: function () { return W; }
  };
})();
