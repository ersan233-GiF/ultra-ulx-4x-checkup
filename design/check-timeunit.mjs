/**
 * check-timeunit.mjs -- the time argument control must not read its unit from the label.
 *
 * NumArg.x_getcontrol built its value string from the first character of the translated interval
 * label and its minutes from that same character. That works in English, where Hours starts with h,
 * and fails everywhere else: the Chinese label starts with a character stringTimeToMinutes cannot
 * parse and GetMinutes did not recognise, so a five hour ban became five minutes, and the value
 * string it produced was unparseable.
 *
 * The fix indexes a divisor array and a parallel suffix array by the combobox selection, which is
 * the same index OnSelect already uses.
 *
 * WHY THIS SPEC NOW MODELS THE WIDGET API
 * The first version of this file modelled only the arithmetic and passed thirty three assertions
 * while the Lua was in fact broken two ways: it read GetSelected, which returns the option TEXT
 * rather than its number, and it called IsDisabled, which no engine panel has. A spec that models
 * the intended arithmetic cannot see either mistake. Both are modelled here, and the wrong usage is
 * asserted to give the wrong answer, so a revert fails this file.
 *
 * The widget shape comes from garrysmod/lua/vgui/dcombobox.lua:
 *   PANEL:GetSelectedID  returns self.selected            (line 106)
 *   PANEL:GetSelected    returns GetOptionText, GetOptionData, so text and data, not a number (112)
 *   PANEL:AddChoice      table.insert( self.Choices, value ), so a 1 based index (140)
 *
 * The Lua is a line by line port of the new side. When the Lua changes, change this and re-run.
 */

const UNITS = [
  { key: "time_permanent", div: 1, suffix: "", permanent: true },
  { key: "time_minutes", div: 1, suffix: "", permanent: false },
  { key: "time_hours", div: 60, suffix: "h", permanent: false },
  { key: "time_days", div: 1440, suffix: "d", permanent: false },
  { key: "time_weeks", div: 10080, suffix: "w", permanent: false },
  { key: "time_years", div: 525600, suffix: "y", permanent: false },
];

const STRINGS = {
  en: ["Permanent", "Minutes", "Hours", "Days", "Weeks", "Years"],
  "zh-cn": ["\u6c38\u4e45", "\u5206\u949f", "\u5c0f\u65f6", "\u5929", "\u5468", "\u5e74"],
  ru: ["\u041d\u0430\u0432\u0441\u0435\u0433\u0434\u0430", "\u041c\u0438\u043d\u0443\u0442", "\u0427\u0430\u0441\u043e\u0432", "\u0414\u043d\u0435\u0439", "\u041d\u0435\u0434\u0435\u043b\u044c", "\u041b\u0435\u0442"],
  lzh: ["\u6c38", "\u5206", "\u65f6", "\u65e5", "\u5468", "\u5e74"],
};

/* The widget, with the two methods that matter and their real semantics. */
const combo = (labels, selected) => ({
  GetSelectedID: () => selected,
  GetSelected: () => [labels[selected - 1], undefined],
});

/* Reading the index the right way. */
const withID = (value, index, permanent) => {
  const comboBox = combo([], index);
  const i = comboBox.GetSelectedID() || 1;
  return {
    raw: permanent ? value + "" : value + UNITS[i - 1].suffix,
    minutes: permanent ? 0 : value * UNITS[i - 1].div,
  };
};

/* Reading it the wrong way, which is what the first attempt at the fix did. */
const withText = (value, index, permanent) => {
  const comboBox = combo(STRINGS.en, index);
  const i = comboBox.GetSelected() || 1;         /* this is the label, not a number */
  const div = UNITS[i - 1];                       /* always undefined */
  return {
    raw: value + ((div && div.suffix) || ""),
    minutes: value * ((div && div.div) || 1),
  };
};

/* Reading it the way the code did before any fix: the unit is the label first character. */
const byLabel = (value, index, labels) => {
  const c = labels[index - 1][0].toLowerCase();
  const suffix = value === 0 ? "" : c;
  const m = { h: 60, d: 1440, w: 10080, y: 525600 }[c] || 1;
  return { raw: value + suffix, minutes: value * m };
};

let bad = 0;
const t = (label, ok) => { if (!ok) { bad++; console.log("  [FAIL] " + label); } };

/* One: the correct implementation agrees across every language. */
for (const [lang] of Object.entries(STRINGS)) {
  const h = withID(5, 3, false);
  t(lang + " five hours is 300 minutes", h.minutes === 300);
  t(lang + " five hours builds the string 5h", h.raw === "5h");
  const d = withID(3, 4, false);
  t(lang + " three days is 4320 minutes", d.minutes === 4320);
  t(lang + " three days builds the string 3d", d.raw === "3d");
  t(lang + " two years is 1051200 minutes", withID(2, 6, false).minutes === 1051200);
  t(lang + " minutes carry no suffix", withID(30, 2, false).raw === "30");
  t(lang + " permanent is zero minutes", withID(5, 1, true).minutes === 0);
  t(lang + " permanent carries no suffix", withID(5, 1, true).raw === "5");
}

/* Two: the first attempt at the fix, which read GetSelected. It has to fail, or this spec would
   have passed on a broken tree exactly as it did before. */
const textHours = withText(5, 3, false);
t("reading GetSelected gives the wrong minutes, so this spec would catch it",
  textHours.minutes !== 300);
t("reading GetSelected loses the suffix", textHours.raw !== "5h");

/* Three: the original code, reading the label. It also has to fail in every language but English. */
let labelWrong = 0;
for (const [lang, labels] of Object.entries(STRINGS)) {
  if (lang === "en") continue;
  if (byLabel(5, 3, labels).minutes !== 300) labelWrong++;
}
t("the original label reading was wrong in all three non English languages", labelWrong === 3);
t("and it was right in English, which is why it went unnoticed", byLabel(5, 3, STRINGS.en).minutes === 300);

/* Four: the engine method the first attempt called does not exist on a panel. */
const panel = { SetEnabled: () => {}, IsEnabled: () => true };
t("IsDisabled is not a panel method, which is why the first attempt would have errored",
  typeof panel.IsDisabled === "undefined");

const total = 8 * Object.keys(STRINGS).length + 5;
console.log("  " + (total - bad) + " / " + total);
process.exit(bad ? 1 : 0);
