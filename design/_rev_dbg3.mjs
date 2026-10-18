
import { open, IN, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
const S = IN('return JSON.stringify({cur:(w.ULX_PAGES&&w.ULX_PAGES.current())||null, spId:(w.ULX_SUBPANEL&&w.ULX_SUBPANEL.currentId&&w.ULX_SUBPANEL.currentId())||null, nav:d.querySelectorAll("#ulx-sp-body .ulx-nav-item").length, bodyHidden:d.getElementById("ulx-mainpanel-body").hidden, bodyKids:d.getElementById("ulx-mainpanel-body").childElementCount, sel:[].map.call(d.querySelectorAll(".sidebar-btn.is-selected"),function(b){return b.getAttribute("data-module");}).join(","), btnCount:d.querySelectorAll(".sidebar-btn").length, btn0:d.querySelector(".sidebar-btn")?(d.querySelector(".sidebar-btn").getAttribute("data-module")||"?"):"none", frameX:Math.round(document.getElementById("frame").getBoundingClientRect().x), scrollX:w.scrollX, inner:[w.innerWidth,w.innerHeight].join("x")});');
console.log('BEFORE:', await c.ev(S));
await c.ev(IN('var b=d.querySelector(".sidebar-btn[data-module=logs]");if(b&&!b.classList.contains("is-selected"))b.click();return 1;'));
await sleep(1500);
console.log('AFTER LOGS CLICK:', await c.ev(S));
await c.ev(IN('var b=d.querySelector("#ulx-sp-body .ulx-nav-item[data-page=curve]");if(b)b.click();return !!b;'));
await sleep(2500);
console.log('AFTER CURVE CLICK:', await c.ev(S));
console.log('iframe doc url:', await c.ev(IN('return w.location.href;')));
c.close();
