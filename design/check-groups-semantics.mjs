/**
 * check-groups-semantics.mjs -- the behaviour of the two ported access lookup functions.
 *
 * Ported from ULX v3.81 xgui/groups.lua. The reference handles two shapes of
 * ULib.ucl.groups[group].allow: an array of access names, which means no restriction tag, and a
 * map of access name to tag. Both are covered, and so is the inheritance walk, which must report
 * the group the access actually came from rather than the group asked about.
 *
 * The Lua in ulx/xgui/groups.lua is a line by line port of the two functions below. When that
 * file changes, change this and re-run: node check-groups-semantics.mjs
 */

const groupHasAccess = (ucl, group, access) => {
  const g = ucl.groups[group];
  if (!g) return [false, "", ""];
  for (const [k, v] of Object.entries(g.allow || {})) {
    if (v === access) return [true, group, ""];       /* array form, no tag */
    else if (k === access) return [true, group, v];   /* map form, tag is the value */
  }
  return [false, "", ""];
};

const checkInheritedAccess = (ucl, group, access) => {
  if (ucl.groups[group]) {
    const [found, from, tag] = groupHasAccess(ucl, group, access);
    if (found) return [found, from, tag];
    return checkInheritedAccess(ucl, ucl.groups[group].inherit_from, access);
  }
  return [false, "", ""];
};

/* The default UCL, as ulx/server/ucl.lua builds it, plus one tagged entry. */
const ucl = { groups: {
  user:       { allow: {}, inherit_from: null },
  operator:   { allow: { 1: "ulx kick", 2: "ulx slap" }, inherit_from: "user" },
  admin:      { allow: { "ulx ban": "5", 1: "ulx freeze" }, inherit_from: "operator" },
  superadmin: { allow: {}, inherit_from: "admin" },
} };

const cases = [
  ["operator has ulx kick",            groupHasAccess(ucl, "operator", "ulx kick")[0] === true],
  ["and its tag is empty",             groupHasAccess(ucl, "operator", "ulx kick")[2] === ""],
  ["operator has no ulx ban",          groupHasAccess(ucl, "operator", "ulx ban")[0] === false],
  ["admin has its own ulx freeze",     groupHasAccess(ucl, "admin", "ulx freeze")[0] === true],
  ["admin does not have ulx kick",     groupHasAccess(ucl, "admin", "ulx kick")[0] === false],
  ["admin inherits ulx kick",          checkInheritedAccess(ucl, "admin", "ulx kick")[0] === true],
  ["and the source is operator",       checkInheritedAccess(ucl, "admin", "ulx kick")[1] === "operator"],
  ["superadmin inherits the tag 5",    checkInheritedAccess(ucl, "superadmin", "ulx ban")[2] === "5"],
  ["a plain user has no ulx kick",     checkInheritedAccess(ucl, "user", "ulx kick")[0] === false],
  ["an unknown group returns false",   checkInheritedAccess(ucl, "nope", "x")[0] === false],
];

let bad = 0;
for (const [label, ok] of cases) { if (!ok) bad++; console.log("  [" + (ok ? "OK  " : "FAIL") + "] " + label); }
console.log("  " + (cases.length - bad) + " / " + cases.length);
process.exit(bad ? 1 : 0);
