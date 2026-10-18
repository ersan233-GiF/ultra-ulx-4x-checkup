
import { open, IN, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
console.log('visibility:', await c.ev('document.visibilityState + " hidden=" + document.hidden'));
console.log('rAF firing?', await c.ev('new Promise(function(res){var n=0;function f(){n++;if(n<3)requestAnimationFrame(f);else res("yes "+n);}requestAnimationFrame(f);setTimeout(function(){res("no rAF after 1.5s");},1500);})'));
console.log('iframe state:', await c.ev(IN('return JSON.stringify({hidden:d.hidden,vis:w.document.visibilityState,canvasCls:d.getElementById("ulx-canvas").className,intro:(d.querySelector(".ulx-intro")||{}).outerHTML?"yes":"no",htmlCls:d.documentElement.className,bodyText:d.body.innerText.replace(/\s+/g," ").slice(0,120)});')));
console.log('anim api:', await c.ev(IN('return Object.keys(w).filter(function(k){return /ULX_/.test(k);}).join(",") + " | " + (typeof w.ULX_ANIM) + " " + (w.ULX_ANIM?Object.keys(w.ULX_ANIM).join(","):"-");')));
c.close();
