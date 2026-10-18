/**
 * check-converttime.mjs -- the ban duration display, as an executable spec.
 *
 * xgui.ConvertTime in ulx/xgui/bans.lua built its string from hardcoded English unit names, so a
 * duration never followed a language switch, even though time_years, time_weeks, time_days and
 * time_hours are translated in all four dictionaries. It also had no months: thirty days read as
 * four weeks and two days while time_months sat unused.
 *
 * Minutes are deliberately not a named part. The original always ends with mm:ss, so naming the
 * minutes as well would print them twice.
 *
 * This verifies the algorithm against the real dictionaries. It cannot see the Lua, so it proves
 * the intended behaviour, not that xgui.ConvertTime follows it; the link is that the Lua is a
 * line by line port. The gate covers the other half: it fails if time_months stops being
 * referenced, which is what removing the months branch from the Lua would do.
 *
 * When the Lua changes, change this and re-run:
 *   node check-converttime.mjs <addon lua dir>
 */

import fs from "node:fs";
import path from "node:path";

const LANG = path.join(process.argv[2] || ".", "ulx", "language");
const read = (f) => {
  const m = new Map();
  for (const l of fs.readFileSync(path.join(LANG, f), "utf8").split("\n")) {
    const x = l.match(/T\["([^"]+)"\]\s*=\s*"((?:[^"\\]|\\.)*)"/);
    if (x) m.set(x[1], x[2]);
  }
  return m;
};
const dicts = Object.fromEntries(["zh-cn", "en", "ru", "lzh"].map((n) => [n, read(n + ".lua")]));
const T = (cur) => (k) => dicts[cur].get(k) ?? k;

const UNITS = [
  ["time_years", 31536000], ["time_months", 2592000], ["time_weeks", 604800],
  ["time_days", 86400], ["time_hours", 3600],
];
const convert = (seconds, t) => {
  let left = Math.floor(seconds);
  const parts = [];
  for (const [key, size] of UNITS) {
    if (left >= size) { const n = Math.floor(left / size); left -= n * size; parts.push(n + " " + t(key)); }
  }
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (parts.length ? parts.join(", ") + ", " : "") + mm + ":" + ss;
};

const en = dicts.en;
const cases = [
  ["zero is 00:00",                    convert(0, T("en")) === "00:00"],
  ["fifty nine seconds is 00:59",      convert(59, T("en")) === "00:59"],
  ["sixty seconds is 01:00",           convert(60, T("en")) === "01:00"],
  ["an hour uses time_hours",          convert(3600, T("en")) === "1 " + en.get("time_hours") + ", 00:00"],
  ["a day uses time_days",             convert(86400, T("en")).startsWith("1 " + en.get("time_days"))],
  ["a week uses time_weeks",           convert(604800, T("en")).startsWith("1 " + en.get("time_weeks"))],
  ["thirty days is one month",         convert(2592000, T("en")).startsWith("1 " + en.get("time_months"))],
  ["sixty days is two months",         convert(5184000, T("en")).startsWith("2 " + en.get("time_months"))],
  ["a year uses time_years",           convert(31536000, T("en")).startsWith("1 " + en.get("time_years"))],
  ["Chinese renders a Chinese unit",   convert(86400, T("zh-cn")).startsWith("1 天")],
  ["Russian renders its own unit",     convert(86400, T("ru")).includes(dicts.ru.get("time_days"))],
  ["classical Chinese likewise",       convert(86400, T("lzh")).includes(dicts.lzh.get("time_days"))],
  ["no English leaks into Chinese",    !/year|month|week|day|hour/i.test(convert(63072000, T("zh-cn")))],
  ["minutes appear once, in mm:ss",    convert(90061, T("en")).includes("01:01")],
];

let bad = 0;
for (const [label, ok] of cases) { if (!ok) bad++; console.log("  [" + (ok ? "OK  " : "FAIL") + "] " + label); }
console.log("  " + (cases.length - bad) + " / " + cases.length);
process.exit(bad ? 1 : 0);
