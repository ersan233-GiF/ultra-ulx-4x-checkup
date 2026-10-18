
import { open, IN, sleep } from 'file:///D:/程序/harness远程/ultra-ulx-4x-体检/design/_rev_lib.mjs';
const c = await open();
console.log('url:', await c.ev('location.href'));
console.log('readyState:', await c.ev('document.readyState'));
console.log('frames:', await c.ev('[].map.call(document.querySelectorAll("iframe"),function(f){return f.id+"|"+f.src.slice(0,60)+"|"+f.getBoundingClientRect().width+"x"+f.getBoundingClientRect().height;}).join(" ; ")'));
console.log('bodyHTML head:', String(await c.ev('document.body.innerHTML.slice(0,600)')).replace(/\s+/g,' '));
try {
  console.log('iframe inner:', await c.ev(IN('return JSON.stringify({url:w.location.href,rs:d.readyState,hasCanvas:!!d.getElementById("ulx-canvas"),bodyLen:d.body?d.body.innerHTML.length:0});')));
} catch(e) { console.log('iframe access err', e.message); }
console.log('outer errors:', JSON.stringify(c.errs.slice(0,5)));
c.close();
