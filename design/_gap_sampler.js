window.__S = [];
(function tick(){
  var s = document.getElementById('ulx-sidebar');
  var c = document.getElementById('ulx-userpanel');
  if (s && c) {
    var a = s.getBoundingClientRect(), b = c.getBoundingClientRect();
    window.__S.push([Math.round(performance.now()), Math.round((b.top - a.bottom) * 100) / 100, Math.round(a.height * 10) / 10]);
  }
  if (window.__S.length < 400) requestAnimationFrame(tick);
})();