/**
 * anim.js — 两阶段线性开机动画 (完整 Day 文件坐标驱动)
 *
 * Phase 1 (0-0.5s):
 *   顶部栏↓35px + 底部栏↑35px + 侧栏→171px + 主面板←785px 四面板同时
 *
 * Phase 2 (0.5-1s, Day 7 0% → Day 8 50% → Day 9 100%):
 *   - 搜索框↓25px (500ms全段线性, Day8 50%=12.5px)
 *   - 按钮列队→157.5px (300ms each, 50ms stagger, Day8: B1=79% B6=0%)
 *   - 主面板信息栏↓35px (500ms全段, 推主面板顶边, 保持5px间隙)
 *   - 用户面板↑55px (500ms全段, 压侧栏底边, 保持5px间隙)
 *   - 侧栏: 底部边上压, 460→405 (500ms全段, 顶边固定40)
 *   - 主面板: 顶部边下压, 460→425, top 40→75 (500ms全段, 底边固定500)
 *   - 主面板文字: 动画结束后400ms淡入 (opacity 0→1)
 *
 * 全部线性, Day8 50%关键帧坐标取自drawio SVG.
 */

var ULX_ANIM = (function () {
  'use strict';
  var C = ULX_CONFIG, L = C.layout;
  function lerp(a,b,t){return a+(b-a)*t;}

  function raf(st,delay,dur,up,done){
    var started=false;
    function tick(now){
      if(!started){if(now<st+delay){requestAnimationFrame(tick);return;}started=true;}
      var el=now-st-delay,t=Math.min(el/dur,1);up(t);
      if(t<1)requestAnimationFrame(tick);else{up(1);if(done)done();}
    }
    requestAnimationFrame(tick);
  }

  function animX(el,from,to,st,delay,dur,done){raf(st,delay,dur,function(t){el.style.transform='translateX('+lerp(from,to,t)+'px)';},done);}
  function animY(el,from,to,st,delay,dur,done){raf(st,delay,dur,function(t){el.style.transform='translateY('+lerp(from,to,t)+'px)';},done);}
  function animH(el,from,to,st,delay,dur,done){raf(st,delay,dur,function(t){el.style.height=lerp(from,to,t)+'px';},done);}
  function animTop(el,from,to,st,delay,dur,done){raf(st,delay,dur,function(t){el.style.top=lerp(from,to,t)+'px';},done);}

  function play(onAllComplete){
    var t0=performance.now();
    var P1=500,P2=500; // Phase1+Phase2=1s总计

    var topbar=document.getElementById('ulx-topbar'),
        bottombar=document.getElementById('ulx-bottombar'),
        sidebar=document.getElementById('ulx-sidebar'),
        mainpanel=document.getElementById('ulx-mainpanel'),
        mainpanelhdr=document.getElementById('ulx-mainpanelhdr'),
        userpanel=document.getElementById('ulx-userpanel'),
        search=document.getElementById('ulx-search');
    var btns=document.querySelectorAll('#ulx-btn-list .sidebar-btn');

    /* ---- Phase 2 元素初始位置 ---- */
    if(mainpanelhdr) mainpanelhdr.style.transform = 'translateY(-35px)';
    if(userpanel)    userpanel.style.transform    = 'translateY(55px)';
    if(search)       search.style.transform       = 'translateY(-25px)';
    for(var i=0;i<btns.length;i++) btns[i].style.transform = 'translateX(-157.5px)';
    if(sidebar)   sidebar.style.height   = '460px';
    if(mainpanel){ mainpanel.style.height = '460px'; mainpanel.style.top = '40px'; }

    var total=4+(search?1:0)+btns.length+(mainpanelhdr?1:0)+(userpanel?1:0)+5;
    var done=0;function ok(){done++;if(done>=total&&onAllComplete)onAllComplete();}

    /* ===== Phase 1: 四面板同时向心移动 (0-0.5s) ===== */
    if(topbar){topbar.style.transform='translateY(-35px)';animY(topbar,-35,0,t0,0,P1,ok);}
    if(bottombar){bottombar.style.transform='translateY(35px)';animY(bottombar,35,0,t0,0,P1,ok);}
    if(sidebar){sidebar.style.transform='translateX(-171px)';animX(sidebar,-171,0,t0,0,P1,ok);}
    if(mainpanel){mainpanel.style.transform='translateX(785px)';animX(mainpanel,785,0,t0,0,P1,ok);}

    /* ===== Phase 2: 内部归队 (0.5-1s) ===== */
    var t2=t0+P1;

    // 首帧即切可见
    if(mainpanelhdr) raf(t2,0,0,function(){ mainpanelhdr.style.visibility='visible'; });
    if(userpanel)    raf(t2,0,0,function(){ userpanel.style.visibility='visible'; });

    // 搜索框 (500ms全段线性, Day8 50%=12.5/25px)
    if(search) animY(search,-25,0,t2,0,P2,ok);

    // 按钮列队 (300ms each, 50ms stagger, Day8验证: B1=79.4% B6=0%)
    var BTN=157.5, BTN_DUR=300, BTN_STG=50;
    for(var i=0;i<btns.length;i++){
      (function(btn,from,delay){animX(btn,-from,0,t2,delay,BTN_DUR,ok);})(btns[i],BTN,i*BTN_STG);
    }

    // 主面板信息栏 (topbar子元素, overflow:hidden裁剪)
    if(mainpanelhdr) animY(mainpanelhdr,-35,0,t2,0,P2,ok);

    // 侧栏压缩
    if(sidebar) animH(sidebar,460,L.sidebar.h,t2,0,P2,ok);

    // 主面板压缩
    if(mainpanel){animTop(mainpanel,40,L.mainPanel.y,t2,0,P2,ok);animH(mainpanel,460,L.mainPanel.h,t2,0,P2,ok);}

    // 用户面板: 从底栏"口袋"中上滑, 口袋底板+底栏自然遮挡下半截
    if(userpanel) animY(userpanel,55,0,t2,0,P2,ok);

    // 主面板文字: 动画结束后淡入 (t0+P1+P2 = t0+1000ms)
    var title=document.getElementById('ulx-mainpanel-title'),
        subtitle=document.getElementById('ulx-mainpanel-sub'),
        FADE=400;
    if(title)   raf(t0,P1+P2,FADE,function(t){ title.style.opacity=t; },ok);
    if(subtitle)raf(t0,P1+P2,FADE,function(t){ subtitle.style.opacity=t; },ok);
  }

  function clearTransforms(){
    ['ulx-search','ulx-topbar','ulx-mainpanel','ulx-mainpanelhdr','ulx-userpanel','ulx-bottombar','ulx-sidebar','ulx-mainpanel-title','ulx-mainpanel-sub'].forEach(function(id){
      var el=document.getElementById(id);if(el){el.style.transform='';el.style.opacity='';el.style.top='';}
    });
    var sb=document.getElementById('ulx-sidebar'),mp=document.getElementById('ulx-mainpanel');
    if(sb)sb.style.height=L.sidebar.h+'px';
    if(mp){mp.style.height=L.mainPanel.h+'px';mp.style.top=L.mainPanel.y+'px';}
    // 恢复子元素 top 为布局原始值, 同时重置 visibility 和 transform
    var hdr=document.getElementById('ulx-mainpanelhdr'), up=document.getElementById('ulx-userpanel');
    if(hdr){ hdr.style.transform=''; hdr.style.visibility='hidden'; hdr.style.top=L.mainPanelHdr.y+'px'; }
    if(up) { up.style.transform='';  up.style.visibility='hidden';  up.style.top=L.userPanel.y+'px'; }
    var btns=document.querySelectorAll('#ulx-btn-list .sidebar-btn');
    for(var i=0;i<btns.length;i++)btns[i].style.transform='translateX(0)';
  }

  return{play:play,clearTransforms:clearTransforms};
})();
