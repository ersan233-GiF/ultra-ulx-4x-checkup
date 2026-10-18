/* ============================================================
 * app.js -- application assembly.
 * ============================================================ */
(function (U) {
  'use strict';

  var I = U.icons;

  /* ---------- Module registry, driven by permissions ----------
     access 用 ULX 真实权限字符串；null = 所有人可见。
     数组顺序 = 侧栏顺序（用户拖拽后可覆盖）。 */
  var MODULES = [
    { id: 'items',    label: '道具', access: 'xgui_manageitems'  },
    { id: 'weapons',  label: '武器', access: 'xgui_manageitems'  },
    { id: 'maps',     label: '地图', access: null                },
    { id: 'groups',   label: '权限', access: 'xgui_managegroups' },
    { id: 'bans',     label: '封禁', access: 'xgui_managebans'   },
    { id: 'commands', label: '命令', access: null                },
    { id: 'logs',     label: '日志', access: 'xgui_seelogs'      }
  ];

  var MENU = [
    { action: 'settings',   label: '设置',     icon: 'settings' },
    { action: 'profile',    label: '个人信息', icon: 'profile'  },
    { action: 'disconnect', label: '断开连接', icon: 'logout'   }
  ];

  var ROLE_SETS = {
    superadmin: ['xgui_manageitems', 'xgui_managegroups', 'xgui_managebans',
                 'xgui_managebots', 'xgui_seelogs', 'xgui_svsettings'],
    admin:      ['xgui_manageitems', 'xgui_seelogs'],
    user:       []
  };

  var permissions = null;   // null = 未注入（全部放行）
  var selectedId = null;    // 当前打开的模块；null = 无选中
  var order = null;

  var STORE = 'ulx.nav.order.v3';   // v3: 作废早期测试写入的顺序

  /* ---------- Permissions ---------- */
  function can(access) {
    if (!access) return true;
    if (!permissions) return true;
    return permissions.indexOf(access) >= 0;
  }
  U.setPermissions = function (list) { permissions = list || null; };
  U.getPermissions = function () { return permissions; };

  function visibleModules() {
    var out = [];
    for (var i = 0; i < MODULES.length; i++) if (can(MODULES[i].access)) out.push(MODULES[i]);
    return out;
  }

  /* ---------- Order persistence ---------- */
  function loadOrder() { try { return JSON.parse(window.localStorage.getItem(STORE) || 'null'); } catch (e) { return null; } }
  function saveOrder(ids) { try { window.localStorage.setItem(STORE, JSON.stringify(ids)); } catch (e) {} }

  function applyOrder(list) {
    if (!order || !order.length) return list.slice();
    var by = {}, out = [];
    for (var i = 0; i < list.length; i++) by[list[i].id] = list[i];
    for (var j = 0; j < order.length; j++) if (by[order[j]]) { out.push(by[order[j]]); delete by[order[j]]; }
    for (var k = 0; k < list.length; k++) if (by[list[k].id]) out.push(list[k]);
    return out;
  }

  /* ---------- Render: navigation ---------- */
  function renderNav(filter) {
    var nav = document.getElementById('nav');
    var list = applyOrder(visibleModules());
    var q = (filter || '').trim().toLowerCase();

    nav.innerHTML = '';
    if (q) {
      var g = document.createElement('div');
      g.className = 'nav-group';
      g.textContent = '搜索结果';
      nav.appendChild(g);
    }

    var shown = 0;
    list.forEach(function (m) {
      if (q && m.label.toLowerCase().indexOf(q) < 0) return;
      shown++;
      var el = document.createElement('div');
      el.className = 'nav-item';
      el.setAttribute('role', 'link');
      el.setAttribute('tabindex', '0');
      el.setAttribute('data-id', m.id);
      if (m.id === selectedId) el.setAttribute('aria-current', 'page');
      el.innerHTML = '<span class="ico">' + I.get(m.id, 16) + '</span>' +
                     '<span class="label">' + m.label + '</span>' +
                     '<span class="grip">' + I.get('grip', 14) + '</span>';
      nav.appendChild(el);
    });

    if (q && shown === 0) {
      var e = document.createElement('div');
      e.className = 'nav-group';
      e.style.textTransform = 'none';
      e.style.letterSpacing = '0';
      e.textContent = '没有匹配的模块';
      nav.appendChild(e);
    }

    bindNav(nav);
  }

  function selectModule(id) {
    selectedId = id;
    var all = document.querySelectorAll('.nav-item');
    for (var i = 0; i < all.length; i++) {
      if (all[i].getAttribute('data-id') === id) all[i].setAttribute('aria-current', 'page');
      else all[i].removeAttribute('aria-current');
    }
    var m = null;
    for (var k = 0; k < MODULES.length; k++) if (MODULES[k].id === id) m = MODULES[k];
    document.getElementById('content-title').textContent = m ? m.label : '控制台';
    var crumb = document.getElementById('crumbs');
    if (crumb) crumb.innerHTML = '<span class="sep">/</span><span class="cur">' + (m ? m.label : '控制台') + '</span>';
    renderContent(m);
    if (U.onModule) U.onModule(id);
  }

  /* ---------- Render: content, empty state ---------- */
  function renderContent(m) {
    var c = document.getElementById('content');
    if (!m) {
      c.innerHTML = '<div class="empty">' + I.get('inbox', 28) +
        '<div class="big">未打开任何模块</div>' +
        '<div>从左侧选择一个模块开始</div></div>';
      return;
    }
    c.innerHTML = '<div class="empty">' + I.get('inbox', 28) +
      '<div class="big">' + m.label + '</div>' +
      '<div>面板内容待接入</div></div>';
  }

  /* ---------- Render: user menu ---------- */
  function renderMenu() {
    var box = document.getElementById('user-menu');
    var html = '';
    MENU.forEach(function (it, i) {
      if (it.action === 'disconnect') html += '<div class="menu-sep"></div>';
      html += '<div class="menu-item" role="menuitem" tabindex="-1" data-action="' + it.action + '">' +
              '<span class="ico">' + I.get(it.icon, 16) + '</span>' + it.label + '</div>';
    });
    box.innerHTML = html;
  }

  /* ---------- Render: theme switch mount ---------- */
  function renderThemeSwitch() {
    var box = document.getElementById('themeSwitch');
    var colors = { linear: '#010102', apple: '#ffffff', claude: '#faf9f5' };
    box.innerHTML = '';
    U.theme.list().forEach(function (n) {
      var b = document.createElement('button');
      b.setAttribute('data-theme-btn', n);
      b.title = U.themes[n].label;
      b.style.background = colors[n];
      if (n === U.theme.current()) b.className = 'on';
      b.onclick = function () { U.theme.set(n); renderThemeSwitch(); };
      box.appendChild(b);
    });
  }

  /* ---------- Icon fill ---------- */
  function fillStaticIcons() {
    var s = document.querySelector('.search-wrap');
    if (s && !s.querySelector('svg')) s.insertAdjacentHTML('afterbegin', I.get('search', 15));
    var wc = { min: 'winMin', max: 'winMax', close: 'winClose' };
    document.querySelectorAll('.win-ctrl').forEach(function (b) {
      b.innerHTML = I.get(wc[b.getAttribute('data-win')], 14);
    });
    var card = document.getElementById('user-card');
    if (card && !card.querySelector('.caret')) {
      card.insertAdjacentHTML('beforeend', '<span class="caret">' + I.get('caret', 14) + '</span>');
    }
  }

  /* ---------- Interaction: navigation, click, keyboard and drag reorder ---------- */
  var drag = null;
  var HOLD = 320, TOL = 6;

  function bindNav(nav) {
    if (nav.__bound) return;
    nav.__bound = true;

    nav.addEventListener('click', function (e) {
      var el = e.target.closest('.nav-item');
      if (!el || drag && drag.moved) return;
      selectModule(el.getAttribute('data-id'));
    });

    nav.addEventListener('keydown', function (e) {
      var el = e.target.closest('.nav-item');
      if (!el) return;
      var items = [].slice.call(nav.querySelectorAll('.nav-item'));
      var i = items.indexOf(el);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectModule(el.getAttribute('data-id')); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
    });

    nav.addEventListener('mousedown', function (e) {
      var el = e.target.closest('.nav-item');
      if (!el || e.button !== 0) return;
      e.preventDefault();
      var byGrip = !!(e.target.closest && e.target.closest('.grip'));
      drag = { el: el, y: e.clientY, x: e.clientX, armed: false, moved: false, from: 0, to: 0 };
      el.classList.add('is-pressed');
      if (byGrip) {
        /* The handle is an explicit drag signal, so a press starts the drag with no long press */
        drag.armed = true;
        el.classList.remove('is-pressed');
        el.classList.add('is-armed', 'is-dragging');
        document.body.style.cursor = 'grabbing';
        var list0 = [].slice.call(nav.querySelectorAll('.nav-item'));
        drag.from = drag.to = list0.indexOf(el);
        return;
      }
      drag.timer = setTimeout(function () {
        if (!drag) return;
        drag.armed = true;
        el.classList.remove('is-pressed');
        el.classList.add('is-armed', 'is-dragging');
        document.body.style.cursor = 'grabbing';
        var items = [].slice.call(nav.querySelectorAll('.nav-item'));
        drag.from = drag.to = items.indexOf(el);
      }, HOLD);
    });

    document.addEventListener('mousemove', function (e) {
      if (!drag) return;
      var dy = e.clientY - drag.y;
      if (!drag.armed) {
        if (Math.abs(dy) > TOL || Math.abs(e.clientX - drag.x) > TOL) cancelDrag();
        return;
      }
      drag.moved = true;
      drag.el.style.transform = 'translateY(' + dy + 'px)';
      var items = [].slice.call(nav.querySelectorAll('.nav-item'));
      var step = drag.el.offsetHeight + 2;
      var to = Math.max(0, Math.min(items.length - 1, drag.from + Math.round(dy / step)));
      if (to !== drag.to) {
        drag.to = to;
        items.forEach(function (it, idx) {
          if (it === drag.el) { it.style.transform = 'translateY(' + dy + 'px)'; return; }
          var shift = 0;
          if (drag.from < to && idx > drag.from && idx <= to) shift = -step;
          else if (drag.from > to && idx < drag.from && idx >= to) shift = step;
          it.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
        });
      }
    });

    document.addEventListener('mouseup', function () {
      if (!drag) return;
      var d = drag;
      var moved = d.armed && d.moved, from = d.from, to = d.to;
      cancelDrag();
      if (moved && from !== to) {
        var ids = [].slice.call(nav.querySelectorAll('.nav-item')).map(function (b) { return b.getAttribute('data-id'); });
        ids.splice(to, 0, ids.splice(from, 1)[0]);
        order = ids; saveOrder(ids);
        renderNav(document.getElementById('search').value);
      }
    });
  }

  function cancelDrag() {
    if (!drag) return;
    clearTimeout(drag.timer);
    drag.el.classList.remove('is-pressed', 'is-armed', 'is-dragging');
    drag.el.style.transform = '';
    document.body.style.cursor = '';
    [].slice.call(document.querySelectorAll('.nav-item')).forEach(function (it) { it.style.transform = ''; });
    drag = null;
  }

  /* ---------- Interaction: user menu ---------- */
  function initUserMenu() {
    var card = document.getElementById('user-card');
    var menu = document.getElementById('user-menu');
    var items = [].slice.call(menu.querySelectorAll('.menu-item'));
    var open = false;

    function setOpen(v) {
      open = v;
      menu.classList.toggle('is-open', v);
      menu.setAttribute('aria-hidden', v ? 'false' : 'true');
      card.setAttribute('aria-expanded', v ? 'true' : 'false');
      items.forEach(function (it) { it.setAttribute('tabindex', v ? '0' : '-1'); });
      if (v) setTimeout(function () { if (open && items[0]) items[0].focus(); }, 200);
    }

    card.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!open); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(!open); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); }
      else if (e.key === 'Escape') setOpen(false);
    });
    items.forEach(function (it, i) {
      it.addEventListener('click', function (e) { e.stopPropagation(); setOpen(false); if (U.onUserMenu) U.onUserMenu(it.getAttribute('data-action')); });
      it.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(false); if (U.onUserMenu) U.onUserMenu(it.getAttribute('data-action')); }
        else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); card.focus(); }
      });
    });
    document.addEventListener('click', function (e) {
      if (open && !card.contains(e.target) && !menu.contains(e.target)) setOpen(false);
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { setOpen(false); card.focus(); } });
  }

  /* ---------- Status bar ---------- */
  function tickClock() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    document.getElementById('sb-clock').textContent = p(d.getHours()) + ':' + p(d.getMinutes());
  }

  U.setStatus = function (o) {
    o = o || {};
    if (o.server !== undefined) document.getElementById('sb-server').textContent = o.server;
    if (o.players !== undefined) document.getElementById('sb-players').textContent = o.players;
    if (o.max !== undefined) document.getElementById('sb-max').textContent = o.max;
    if (o.map !== undefined) document.getElementById('sb-map').textContent = o.map;
    if (o.ping !== undefined) document.getElementById('sb-ping').textContent = o.ping;
  };
  U.setUser = function (o) {
    o = o || {};
    var card = document.getElementById('user-card');
    if (o.name !== undefined) card.querySelector('.user-name').textContent = o.name;
    if (o.steamid !== undefined) card.querySelector('.user-sub').textContent = o.steamid;
    if (o.initial !== undefined) document.querySelector('.avatar').textContent = o.initial;
  };

  /* ---------- Debug helpers ---------- */
  U.debug = {
    /** Print every resolved token value; call ulx.debug.dump() in the console. */
    dump: function () {
      var t = U.t, out = {
        viewport: U.viewport(),
        scale: U.scale(), scaleText: U.scaleText(),
        theme: U.theme.current(),
        space: {}, radius: {}, size: {}, font: {}, color: {}
      };
      for (var i = 0; i <= 9; i++) out.space[i] = t.space(i);
      ['none','xs','sm','md','lg','xl','xxl','pill'].forEach(function (n) { out.radius[n] = t.radius(n); });
      ['topbar-h','statusbar-h','sidebar-w','userbar-h','nav-h','btn-h','input-h','row-h','avatar'].forEach(function (n) { out.size[n] = t.size(n); });
      Object.keys(U.raw.font).forEach(function (n) { out.font[n] = t.font(n); });
      ['canvas','surface-1','surface-2','hairline','ink','ink-muted','ink-subtle','accent','danger','success'].forEach(function (n) { out.color[n] = t.color(n); });
      if (window.console) console.table ? (console.log(out), console.table(out.font)) : console.log(out);
      return out;
    },
    /** Overlay a ruler for measuring spacing; call ulx.debug.ruler(true). */
    ruler: function (on) {
      var id = 'ulx-ruler';
      var ex = document.getElementById(id);
      if (!on) { if (ex) ex.remove(); return; }
      if (ex) return;
      var d = document.createElement('div');
      d.id = id;
      d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;' +
        'background-image:linear-gradient(to right,rgba(255,0,128,.18) 0 1px,transparent 1px),' +
        'linear-gradient(to bottom,rgba(255,0,128,.18) 0 1px,transparent 1px);background-size:8px 8px';
      document.body.appendChild(d);
    }
  };

  /* ---------- Startup ---------- */
  function boot() {
    /* Permissions come from ?role= in the browser and from ULX.setPermissions() in GMod. */
    (function () {
      var m = location.search.match(/[?&]role=([a-zA-Z]+)/);
      if (m && ROLE_SETS[m[1]]) permissions = ROLE_SETS[m[1]];
      var th = location.search.match(/[?&]theme=([a-z]+)/);
      if (th && U.themes[th[1]]) U.theme.set(th[1]);
    })();

    U.theme.restore();
    U.theme.apply();
    renderThemeSwitch();
    fillStaticIcons();
    renderMenu();
    order = loadOrder();
    renderNav('');
    renderContent(null);
    initUserMenu();
    tickClock();
    setInterval(tickClock, 10000);

    document.querySelectorAll('.win-ctrl').forEach(function (b) {
      b.addEventListener('click', function () { if (U.onWindow) U.onWindow(b.getAttribute('data-win')); });
    });

    var search = document.getElementById('search');
    search.addEventListener('input', function () { renderNav(search.value); });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { search.value = ''; renderNav(''); search.blur(); }
    });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { U.theme.apply(); }, 120);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* Exposed for callers */
  U.selectModule = selectModule;
  U.visibleModules = visibleModules;
  U.MODULES = MODULES;
  U.ROLE_SETS = ROLE_SETS;

})(window.ULX);
