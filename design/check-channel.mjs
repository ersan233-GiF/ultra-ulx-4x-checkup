/**
 * Channel field order gate.
 *
 * The localized message channel broke once with three senders writing one boolean where the
 * receiver read two. Every other gate passed: the syntax was valid, the brackets balanced, and
 * nothing errored at load. The mismatch is only visible when each sender write sequence is
 * compared against the receiver read sequence, which is what this does.
 *
 * Run: node design/check-channel.mjs [path to language.lua]
 */
import fs from "node:fs";
import path from "node:path";

const DEFAULT = "E:\\steam\\steamapps\\common\\GarrysMod\\garrysmod\\ultra ulx 开发调试目录\\lua\\ulx\\shared\\language.lua";
const file = process.argv[2] || DEFAULT;

if (!fs.existsSync(file)) { console.log("[FATAL] not found: " + file); process.exit(9); }
const src = fs.readFileSync(file, "utf8");

let pass = 0;
const fail = [];
const ok = (n) => { pass++; console.log("  ok   " + n); };
const bad = (n, d) => { fail.push(n); console.log("  FAIL " + n + (d ? "  " + d : "")); };
const lineOf = (i) => src.slice(0, i).split("\n").length;

/* Every net read or write call in source order, as ReadKind or WriteKind. */
function fields(text) {
  const out = [];
  const re = /net\.(Read|Write)([A-Za-z]+)\s*\(([^)]*)\)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const verb = m[1], what = m[2];
    if (what === "Start" || what === "Receive" || what === "Send" || what === "Broadcast" || what === "SendToServer") continue;
    out.push(verb + what + "(" + m[3].replace(/\s+/g, "") + ")");
  }
  return out;
}
const kind = (f) => f.replace(/\(.*$/, "");

/* Receiver: net.Receive through the end of its enclosing function. */
const rxAt = src.indexOf('net.Receive("ulx_localized_msg"');
if (rxAt < 0) { console.log("[FATAL] no receiver for ulx_localized_msg"); process.exit(9); }
const tail = src.indexOf("\n\tend)", rxAt);
const rxText = src.slice(rxAt, tail < 0 ? src.length : tail);
const rxFields = fields(rxText);

/* Sender: net.Start through its net.Send or net.Broadcast. That span is exactly the payload. */
const senders = [];
let at = 0;
for (;;) {
  const i = src.indexOf('net.Start("ulx_localized_msg")', at);
  if (i < 0) break;
  const rest = src.slice(i);
  const sendAt = rest.search(/net\.(Send|Broadcast|SendToServer)\s*\(/);
  const end = sendAt < 0 ? src.length : i + sendAt;
  senders.push({ at: i, fields: fields(src.slice(i, end)) });
  at = end + 1;
}

console.log("channel gate: " + path.basename(file));
console.log("  receiver at line " + lineOf(rxAt) + ", reads " + rxFields.length + " field(s)");
console.log("  " + senders.length + " sender(s)");

if (rxFields.length && kind(rxFields[0]) === "ReadUInt") ok("receiver reads the version byte first");
else bad("receiver does not read the version byte first", rxFields[0] || "nothing");

/* The shape is declared here rather than inferred from where the guards happen to sit. The
   receiver writes hasTail unconditionally even though it reads it behind a guard, so deriving
   the mandatory set from the guard position undercounts by one and misses exactly the defect
   this gate exists for. Changing the layout means changing this list and L.PROTO together. */
const PROTOCOL = {
  versionType: "UInt",
  versionBits: 8,
  head: ["String", "Table", "Color", "Bool", "Bool"],   // key, params, colour, toConsole, hasTail
  tail: ["String", "Color"],                            // second text and its colour
};

const expectedHead = [PROTOCOL.versionType, ...PROTOCOL.head];
const bits = (x) => { const m = /\((\d+)\)/.exec(x); return m ? Number(m[1]) : NaN; };
if (bits(rxFields[0] || "") === PROTOCOL.versionBits) ok("receiver reads the version as " + PROTOCOL.versionBits + " bits");
else bad("receiver reads the version as " + bits(rxFields[0] || "") + " bits, expected " + PROTOCOL.versionBits);
const rxHead = rxFields.slice(0, expectedHead.length).map((x) => kind(x).replace(/^Read/, ""));
if (JSON.stringify(rxHead) === JSON.stringify(expectedHead)) {
  ok("receiver reads the declared head: " + expectedHead.join(", "));
} else {
  bad("receiver head is " + rxHead.join(", ") + ", the contract says " + expectedHead.join(", "));
}
if (rxFields.length >= expectedHead.length + PROTOCOL.tail.length) ok("receiver reads the tail behind a guard");
else bad("receiver does not read both tail fields");

for (const s of senders) {
  const label = "sender at line " + lineOf(s.at);
  const w = s.fields.map((x) => kind(x).replace(/^Write/, ""));
  const head = w.slice(0, expectedHead.length);
  if (JSON.stringify(head) !== JSON.stringify(expectedHead)) {
    bad(label, "writes " + head.join(", ") + " where the head must be " + expectedHead.join(", "));
    continue;
  }
  const carriesTail = /Bool\(true\)/.test(s.fields[expectedHead.length - 1] || "");
  const tail = w.slice(expectedHead.length);
  if (carriesTail) {
    if (JSON.stringify(tail) === JSON.stringify(PROTOCOL.tail)) ok(label + "  head and tail");
    else bad(label, "sets hasTail but writes " + (tail.join(", ") || "no tail"));
  } else if (tail.length === 0) {
    ok(label + "  head only");
  } else {
    bad(label, "writes " + tail.length + " field(s) past the head without setting hasTail");
  }
}

if (/^L\.PROTO\s*=\s*\d+/m.test(src)) ok("L.PROTO is defined");
else bad("L.PROTO is not defined");
if (senders.length && senders.every((s) => /^WriteUInt\(L\.PROTO/.test(s.fields[0] || ""))) ok("every sender writes L.PROTO first");
else bad("at least one sender does not write L.PROTO first");

console.log("");
console.log(pass + " passed, " + fail.length + " failed");
process.exit(fail.length ? 1 : 0);