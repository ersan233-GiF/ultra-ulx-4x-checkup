/**
 * text.js -- the text layer.
 *
 * Every user facing string comes from here; no literal belongs in a page.
 * Markup carries data-t="key" and apply() fills it, so setLang() is all a language needs.
 *
 *   ULX_T('win.back')            returns the string for the current language
 *   ULX_TEXT.setLang('en')        switches the whole page at once
 *   <div data-t="win.close">      filled by apply()
 *   <div data-t="x" data-t-attr="data-tip">  writes the attribute instead of text
 *
 * A missing key falls back through current language, then Chinese, then the key itself,
 */
var ULX_TEXT = (function () {
  'use strict';

  var LANG = 'zh';
  var listeners = [];

  var DICT = {
    zh: {
      'app.title':        'Ultra Ulx',
      'panel.title':      'ultra ulx',
      'panel.sub':        '感谢您的使用',
      'panel.empty':      '这个模块还没有内容',
      'search.placeholder': '搜索',

      'nav.items':        '道具',
      'nav.weapons':      '武器',
      'nav.maps':         '地图',
      'nav.groups':       '权限',
      'nav.bans':         '封禁',
      'nav.commands':     '命令',
      'nav.logs':         '日志',

      'user.avatar':      '?',      'user.steamid':     'steamID',
      'user.online':      '在线时长',
      'user.profile':     '个人信息',
      'user.settings':    '设置',

      'bottom.server':    '当前服务器:',
      'bottom.players':   '玩家数量:',
      'bottom.map':       '当前地图:',
      'bottom.divider':   '|',

      'win.back':         '返回上一级',
      'win.home':         '回到开屏页',
      'win.close':        '关闭窗口',

      'value.none':       'null',
      'value.ping':       'null/ms',
      'value.date':       '-',
      'value.empty':      '—',

      'err.denied':       '没有权限查看这个内容',
      'err.badplayer':    '玩家信息无效',
      'err.nosid':        '缺少玩家标识',
      'err.nokind':       '未知的查询类型',
      'err.offline':      '取不到数据（游戏未运行且无缓存）',
      'err.unknown':      '取数失败，请稍后重试',
      'page.stale':       '（缓存数据，游戏未运行）',
      'page.loading':     '加载中…',
      'me.cmds':          '指令',
      'online.more.pre':  '另有 ',
      'online.more.post': ' 人未显示',
      'tl.filter.time':   '时间',
      'tl.since.h1':      '最近 1 小时',
      'tl.since.h24':     '最近 24 小时',
      'tl.since.d7':      '最近 7 天',
      'tl.capped':        '（仅显示最新 200 条）',
      'tl.failed':        '取数失败，请稍后重试',
      'tl.col.time':      '时刻',
      'tl.col.who':       '玩家',
      'tl.col.what':      '事件',
      'tl.col.target':    '对象 / 详情',
      'pd.title':         '玩家详情',
      'pd.pick':          '选择玩家',
      'pd.sessions':      '会话时长',
      'pd.recent':        '最近流水',
      'pd.none':          '没有可查看的玩家',
      'pd.notfound':      '没有这个玩家的记录',
      'pd.denied':        '没有权限查看他人详情',
      'pd.back':          '返回列表',
      'logs.curve':       '在线曲线',
      'cv.bucketStale':   '（粒度未生效，显示的是全量分桶）',
      'cv.range':         '范围',
      'cv.bucket':        '粒度',
      'cv.r24h':          '最近 24 小时',
      'cv.r7d':           '最近 7 天',
      'cv.r30d':          '最近 30 天',
      'cv.b10m':          '10 分钟',
      'cv.b1h':           '1 小时',
      'cv.b1d':           '1 天',
      'cv.peak':          '峰值',
      'cv.avg':           '平均',
      'cv.empty':         '这段时间还没有采样数据',
      'cv.denied':        '没有权限查看在线曲线',
      'cv.legend.peak':   '峰值',
      'cv.legend.avg':    '平均',
      'logs.timeline':    '时间线',
      'tl.filter.evt':    '事件',
      'tl.filter.map':    '地图',
      'tl.filter.actor':  '玩家',
      'tl.filter.all':    '全部',
      'tl.filter.reset':  '重置',
      'tl.count':         '共 ',
      'tl.count.post':    ' 条',
      'tl.empty':         '没有符合条件的事件',
      'tl.denied':        '没有权限查看全服时间线',
      'tl.more.pre':      '另有 ',
      'tl.more.post':     ' 条未显示',

      'evt.join':         '进入服务器',
      'evt.leave':        '离开服务器',
      'evt.respawn':      '重生',
      'evt.kill':         '击杀',
      'evt.death_env':    '意外死亡',
      'evt.suicide':      '自杀',
      'evt.chat':         '发言',
      'evt.namechange':   '改名',
      'evt.spawn':        '生成',
      'evt.command':      '执行指令',
      'evt.mapchange':    '换图',
      'logs.title':       '日志与统计',
      'logs.online':      '在线',
      'logs.me':          '我的记录',

      'online.count':     '当前在线',
      'online.nick':      '昵称',
      'online.time':      '时长',
      'online.kills':     '击杀',
      'online.deaths':    '死亡',
      'online.cmds':      '指令',
      'online.empty':     '当前没有其他玩家在线',
      'online.denied':    '没有权限查看在线列表',

      'me.total':         '总时长',
      'me.kills':         '击杀',
      'me.deaths':        '死亡',
      'me.joins':         '进服次数',
      'me.sessions':      '最近会话',
      'me.events':        '最近动态',
      'me.first':         '首次进入',
      'me.last':          '最后进入',
      'me.empty':         '还没有记录',
      'me.nosession':     '本次是第一次进服',

      'unit.people':      '人',
      'unit.times':       '次',
    },
    en: {
      'app.title':        'Ultra ULX',
      'panel.title':      'ultra ulx',
      'panel.sub':        'Thanks for using',
      'panel.empty':      'Nothing here yet',
      'search.placeholder': 'Search',

      'nav.items':        'Items',
      'nav.weapons':      'Weapons',
      'nav.maps':         'Maps',
      'nav.groups':       'Groups',
      'nav.bans':         'Bans',
      'nav.commands':     'Commands',
      'nav.logs':         'Logs',

      'user.avatar':      '?',      'user.steamid':     'steamID',
      'user.online':      'Online',
      'user.profile':     'Profile',
      'user.settings':    'Settings',

      'bottom.server':    'Server:',
      'bottom.players':   'Players:',
      'bottom.map':       'Map:',
      'bottom.divider':   '|',

      'win.back':         'Go back',
      'win.home':         'Home',
      'win.close':        'Close window',

      'value.none':       'null',
      'value.ping':       'null/ms',
      'value.date':       '-',
      'value.empty':      '—',

      'err.denied':       'No permission to view this',
      'err.badplayer':    'Invalid player',
      'err.nosid':        'Missing player id',
      'err.nokind':       'Unknown query type',
      'err.offline':      'No data (game offline, no cache)',
      'err.unknown':      'Failed to load, try again later',
      'page.stale':       '(cached, game offline)',
      'page.loading':     'Loading...',
      'me.cmds':          'Cmds',
      'online.more.pre':  'and ',
      'online.more.post': ' more not shown',
      'tl.filter.time':   'Time',
      'tl.since.h1':      'Last hour',
      'tl.since.h24':     'Last 24h',
      'tl.since.d7':      'Last 7 days',
      'tl.capped':        ' (newest 200 only)',
      'tl.failed':        'Failed to load, try again later',
      'tl.col.time':      'Time',
      'tl.col.who':       'Player',
      'tl.col.what':      'Event',
      'tl.col.target':    'Target / detail',
      'pd.title':         'Player detail',
      'pd.pick':          'Pick a player',
      'pd.sessions':      'Session lengths',
      'pd.recent':        'Recent activity',
      'pd.none':          'No player to show',
      'pd.notfound':      'No records for this player',
      'pd.denied':        'No permission to view other players',
      'pd.back':          'Back to list',
      'logs.curve':       'Online curve',
      'cv.bucketStale':   '(bucket not applied, showing raw)',
      'cv.range':         'Range',
      'cv.bucket':        'Bucket',
      'cv.r24h':          'Last 24h',
      'cv.r7d':           'Last 7 days',
      'cv.r30d':          'Last 30 days',
      'cv.b10m':          '10 min',
      'cv.b1h':           '1 hour',
      'cv.b1d':           '1 day',
      'cv.peak':          'Peak',
      'cv.avg':           'Average',
      'cv.empty':         'No samples in this range',
      'cv.denied':        'No permission to view the online curve',
      'cv.legend.peak':   'Peak',
      'cv.legend.avg':    'Average',
      'logs.timeline':    'Timeline',
      'tl.filter.evt':    'Event',
      'tl.filter.map':    'Map',
      'tl.filter.actor':  'Player',
      'tl.filter.all':    'All',
      'tl.filter.reset':  'Reset',
      'tl.count':         '',
      'tl.count.post':    ' events',
      'tl.empty':         'No events match the filter',
      'tl.denied':        'No permission to view the server timeline',
      'tl.more.pre':      'and ',
      'tl.more.post':     ' more not shown',

      'evt.join':         'joined',
      'evt.leave':        'left',
      'evt.respawn':      'respawned',
      'evt.kill':         'killed',
      'evt.death_env':    'died',
      'evt.suicide':      'suicided',
      'evt.chat':         'said',
      'evt.namechange':   'renamed',
      'evt.spawn':        'spawned',
      'evt.command':      'ran command',
      'evt.mapchange':    'map changed',
      'logs.title':       'Logs & Stats',
      'logs.online':      'Online',
      'logs.me':          'My Records',

      'online.count':     'Online now',
      'online.nick':      'Nick',
      'online.time':      'Time',
      'online.kills':     'Kills',
      'online.deaths':    'Deaths',
      'online.cmds':      'Cmds',
      'online.empty':     'Nobody else is online',
      'online.denied':    'No permission to view the online list',

      'me.total':         'Total time',
      'me.kills':         'Kills',
      'me.deaths':        'Deaths',
      'me.joins':         'Joins',
      'me.sessions':      'Recent sessions',
      'me.events':        'Recent activity',
      'me.first':         'First seen',
      'me.last':          'Last seen',
      'me.empty':         'No records yet',
      'me.nosession':     'This is your first visit',

      'unit.people':      'players',
      'unit.times':       'times',
    }
  };

  /** Look up text: current language, then Chinese, then the fallback, then the key. */
  function t(key, fallback) {
    var cur = DICT[LANG];
    if (cur && cur[key] !== undefined) return cur[key];
    if (DICT.zh[key] !== undefined) return DICT.zh[key];
    return fallback !== undefined ? fallback : key;
  }

  /** Refresh every data-t element for the current language. */
  function apply(root) {
    var scope = root || document;
    var els = scope.querySelectorAll('[data-t]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-t');
      var attr = els[i].getAttribute('data-t-attr');
      if (attr) els[i].setAttribute(attr, t(key));
      else els[i].textContent = t(key);
    }
  }

  /** Register a language change callback, which refreshes imperatively written text. */
  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }

  /**
   * Fills placeholders only: elements carrying data-t-ph.
   *
   * Those hold runtime data such as the date, server name, player name, map, counts and
   * ping. The dictionary value is only an initial placeholder, so this runs once at init
   * and never on a language change, or setLang would wipe live data back to a placeholder.
   */
  function applyPlaceholders(root) {
    var scope = root || document;
    var els = scope.querySelectorAll('[data-t-ph]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.getAttribute('data-live') === '1') continue;   /* live data owns this element */
      el.textContent = t(el.getAttribute('data-t-ph'));
    }
  }

  function setLang(lang) {
    if (!DICT[lang]) return false;
    LANG = lang;
    apply();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](lang); } catch (e) { if (window.console) console.error('[ULX_TEXT] listener failed:', e); }
    }
    return true;
  }

  return {
    t: t,
    apply: apply,
    applyPlaceholders: applyPlaceholders,
    setLang: setLang,
    onChange: onChange,
    lang: function () { return LANG; },
    list: function () { return Object.keys(DICT); },
    dict: function (l) { return DICT[l || LANG] || {}; }
  };
})();

/** Global shorthand: ULX_T('win.back'). */
function ULX_T(key, fallback) { return ULX_TEXT.t(key, fallback); }
