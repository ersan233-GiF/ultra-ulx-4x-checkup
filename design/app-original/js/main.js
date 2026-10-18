/**
 * main.js — 启动控制器
 *
 * 流程：
 *   1. inject.js  → 注入 CSS 变量 + DOM 坐标 + 侧栏按钮
 *   2. 读取 sessionStorage 判读是否需要播放动画
 *   3. 首次加载 → anim.js 播放动画
 *   4. 非首次   → 直接显示
 *   5. 实时日期 → 填入底部栏
 */

(function () {
  'use strict';

  var C = ULX_CONFIG;

  /* ==============================================================
   * 1. 注入
   * ============================================================== */
  ULX_INJECT.inject();

  /* ==============================================================
   * 2. 实时日期
   * ============================================================== */
  function updateDate() {
    var el = document.getElementById('ulx-btm-date');
    if (!el) return;
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    el.textContent = y + '-' + m + '-' + d;
  }
  updateDate();

  /* ==============================================================
   * 3. 开机动画（始终播放，每次刷新/打开都是新会话）
   * ============================================================== */
  ULX_ANIM.play(function () {
    // 动画完成回调 — 可用于后续扩展
  });

})();
