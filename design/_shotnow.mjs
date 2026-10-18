import { pageOptions, shot, describeScreen } from 'file:///D:/程序/harness远程/_shared/viewshot.mjs';
import { chromium } from 'playwright';

const info = await describeScreen();
console.log("screen: " + JSON.stringify(info));
const browser = await chromium.launch();
const page = await browser.newPage(await pageOptions());
const errs = [];
page.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 160)); });
page.on("pageerror", e => errs.push("pageerror: " + String(e).slice(0, 160)));
await page.goto("http://127.0.0.1:18877/preview.html", { waitUntil: "networkidle", timeout: 45000 });
await page.waitForTimeout(2500);
const out = "D:\\程序\\harness远程\\ultra-ulx-4x-体检\\design\\snapshots\\design-now.png";
await shot(page, out);
console.log("saved: " + out);
console.log("console errors: " + JSON.stringify(errs.slice(0, 6)));
await browser.close();