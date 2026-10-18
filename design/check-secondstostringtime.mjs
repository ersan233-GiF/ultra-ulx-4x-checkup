/**
 * check-secondstostringtime.mjs -- ULib.secondsToStringTime, as an executable spec.
 *
 * The function had no months, so a sixty day ban read as eight weeks and four days. Months are
 * inserted between years and weeks, matching the order xgui.ConvertTime uses.
 *
 * The unit names stay English on purpose. This runs on the server for the kick message and for
 * the ban log parameters, and the server has only one dictionary loaded, so taking the names from
 * it would send Chinese to every player whatever their language. Localising a duration inside a
 * log line needs the client to format it, which the message protocol does not support. That limit
 * is recorded in the loss document rather than worked around here.
 *
 * The Lua is a line by line port of the function below. When it changes, change this and re-run.
 */

const format = (secs) => {
  let str = "";
  let mins = Math.ceil(secs / 60);
  const y = 60 * 24 * 365, mo = 60 * 24 * 30, w = 60 * 24 * 7, d = 60 * 24, h = 60;
  const push = (n, word) => { str += n + " " + word + (n > 1 ? "s" : "") + " "; };
  if (mins >= y)  { const n = Math.floor(mins / y);  mins %= y;  push(n, "year"); }
  if (mins >= mo) { const n = Math.floor(mins / mo); mins %= mo; push(n, "month"); }
  if (mins >= w)  { const n = Math.floor(mins / w);  mins %= w;  push(n, "week"); }
  if (mins >= d)  { const n = Math.floor(mins / d);  mins %= d;  push(n, "day"); }
  if (mins >= h)  { const n = Math.floor(mins / h);  mins %= h;  push(n, "hour"); }
  if (mins > 0) push(mins, "minute");
  return str.trim();
};

const cases = [
  ["zero is empty",              format(0) === ""],
  ["a minute",                   format(60) === "1 minute"],
  ["an hour",                    format(3600) === "1 hour"],
  ["an hour and a half",         format(5400) === "1 hour 30 minutes"],
  ["a day",                      format(86400) === "1 day"],
  ["a week",                     format(604800) === "1 week"],
  ["thirty days is a month",     format(2592000) === "1 month"],
  ["sixty days is two months",   format(5184000) === "2 months"],
  ["a year",                     format(31536000) === "1 year"],
  ["two years",                  format(63072000) === "2 years"],
  ["two years and a month",      format(63072000 + 2592000) === "2 years 1 month"],
];

let bad = 0;
for (const [label, ok] of cases) { if (!ok) bad++; console.log("  [" + (ok ? "OK  " : "FAIL") + "] " + label); }
console.log("  " + (cases.length - bad) + " / " + cases.length);
process.exit(bad ? 1 : 0);
