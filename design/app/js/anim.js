/**
 * anim.js -- two phase linear startup animation, driven by the Day file coordinates.
 *
 * Phase 1 (0-0.5s):
 *   Phase 1: the four panels move toward the centre at once.
 *
 * Phase 2, 0.5s to 1s, running Day 7 0% to Day 8 50% to Day 9 100%:
 *   - search box travels 25px, linear over 500ms
 *   - buttons queue over 157.5px, 300ms each with a 50ms stagger
 *   - main info bar travels 35px and pushes the main panel top down, holding a 5px gap
 *   - user panel travels 55px and compresses the sidebar bottom, holding a 5px gap
 *   - sidebar bottom edge rises from 460 to 405 with its top fixed at 40
 *   - main panel shrinks from 460 to 425 and its top moves from 40 to 75, bottom fixed at 500
 *   - main panel text fades in 400ms after the animation ends
 *
 * Every segment is linear; the Day 8 midpoint coordinates come from the drawio SVG.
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
    var P1=500,P2=500; // 1s in total

    var topbar=document.getElementById('ulx-topbar'),
        bottombar=document.getElementById('ulx-bottombar'),
        sidebar=document.getElementById('ulx-sidebar'),
        mainpanel=document.getElementById('ulx-mainpanel'),
        mainpanelhdr=document.getElementById('ulx-mainpanelhdr'),
        userpanel=document.getElementById('ulx-userpanel'),
        search=document.getElementById('ulx-search');
    var btns=document.querySelectorAll('#ulx-btn-list .sidebar-btn');

    /* ---- Phase 2 initial positions ---- */
    if(mainpanelhdr) mainpanelhdr.style.transform = 'translateY(-35px)';
    if(userpanel)    userpanel.style.transform    = 'translateY(55px)';
    if(search)       search.style.transform       = 'translateY(-25px)';
    for(var i=0;i<btns.length;i++) btns[i].style.transform = 'translateX(-157.5px)';
    if(sidebar)   sidebar.style.height   = '460px';
    if(mainpanel){ mainpanel.style.height = '460px'; mainpanel.style.top = '40px'; }

    var total=4+(search?1:0)+btns.length+(mainpanelhdr?1:0)+(userpanel?1:0)+5;
    var done=0;function ok(){done++;if(done>=total&&onAllComplete)onAllComplete();}

    /* ===== Phase 1: four panels move toward the centre, 0 to 0.5s ===== */
    if(topbar){topbar.style.transform='translateY(-35px)';animY(topbar,-35,0,t0,0,P1,ok);}
    if(bottombar){bottombar.style.transform='translateY(35px)';animY(bottombar,35,0,t0,0,P1,ok);}
    if(sidebar){sidebar.style.transform='translateX(-171px)';animX(sidebar,-171,0,t0,0,P1,ok);}
    if(mainpanel){mainpanel.style.transform='translateX(785px)';animX(mainpanel,785,0,t0,0,P1,ok);}

    /* ===== Phase 2: internals settle, 0.5 to 1s ===== */
    var t2=t0+P1;

    // become visible on the first frame
    if(mainpanelhdr) raf(t2,0,0,function(){ mainpanelhdr.style.visibility='visible'; });
    if(userpanel)    raf(t2,0,0,function(){ userpanel.style.visibility='visible'; });

    // search box, linear over the full 500ms
    if(search) animY(search,-25,0,t2,0,P2,ok);

    // buttons queue, 300ms each with a 50ms stagger
    var BTN=157.5, BTN_DUR=300, BTN_STG=50;
    for(var i=0;i<btns.length;i++){
      (function(btn,from,delay){animX(btn,-from,0,t2,delay,BTN_DUR,ok);})(btns[i],BTN,i*BTN_STG);
    }

    // main info bar, a topbar child clipped by overflow hidden
    if(mainpanelhdr) animY(mainpanelhdr,-35,0,t2,0,P2,ok);

    // sidebar compression
    if(sidebar) animH(sidebar,460,L.sidebar.h,t2,0,P2,ok);

    // main panel compression
    if(mainpanel){animTop(mainpanel,40,L.mainPanel.y,t2,0,P2,ok);animH(mainpanel,460,L.mainPanel.h,t2,0,P2,ok);}

    // user panel slides up out of the bottom pocket, which hides its lower half
    if(userpanel) animY(userpanel,55,0,t2,0,P2,ok);

    // main panel text fades in 1000ms after the start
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
    // restore the child top to its layout value and reset visibility and transform
    var hdr=document.getElementById('ulx-mainpanelhdr'), up=document.getElementById('ulx-userpanel');
    if(hdr){ hdr.style.transform=''; hdr.style.visibility='hidden'; hdr.style.top=L.mainPanelHdr.y+'px'; }
    if(up) { up.style.transform='';  up.style.visibility='hidden';  up.style.top=L.userPanel.y+'px'; }
    var btns=document.querySelectorAll('#ulx-btn-list .sidebar-btn');
    for(var i=0;i<btns.length;i++)btns[i].style.transform='translateX(0)';
  }

  return{play:play,clearTransforms:clearTransforms};
})();
