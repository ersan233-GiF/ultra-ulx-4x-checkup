window.__S = [];
(function tick(){
  var mp = document.getElementById('ulx-mainpanel');
  var sb = document.getElementById('ulx-sidebar');
  var se = document.getElementById('ulx-search');
  var b0 = document.querySelectorAll('.sidebar-btn')[0];
  var b5 = document.querySelectorAll('.sidebar-btn')[5];
  if (mp && se && b0) {
    var cs = getComputedStyle(mp), ss = getComputedStyle(sb), qs = getComputedStyle(se);
    var bx = function (e) { return parseFloat(getComputedStyle(e).transform.split(",")[4]); };
    var sy = function (e) { return parseFloat(getComputedStyle(e).transform.split(",")[5]); };
    window.__S.push([performance.now(), parseFloat(cs.top), parseFloat(cs.height), parseFloat(ss.height), sy(se), bx(b0), bx(b5)]);
  }
  if (window.__S.length < 400) requestAnimationFrame(tick);
})();