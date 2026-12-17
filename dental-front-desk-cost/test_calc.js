/* Math checks for the dental front-desk cost calculator.
   Run: node dental-front-desk-cost/test_calc.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var DFDC = require("./calc.js");

assert.strictEqual(DFDC.WEEKS_PER_MONTH, 4.33);
assert.strictEqual(DFDC.AUTOMATE_AT, 60);
assert.strictEqual(DFDC.ASSIST_AT, 20);
assert.strictEqual(DFDC.TASKS.length, 8);
assert.strictEqual(DFDC.DEFAULTS.currentWage, 36);
assert.strictEqual(DFDC.DEFAULTS.currentHours, 40);
assert.strictEqual(DFDC.DEFAULTS.overheadPct, 25);
assert.strictEqual(DFDC.DEFAULTS.optionWage, 18);
assert.strictEqual(DFDC.DEFAULTS.optionHours, 24);
assert.strictEqual(DFDC.DEFAULTS.aiMonthly, 300);

DFDC.TASKS.forEach(function (t) {
  assert.strictEqual(t.locked, DFDC.isLocked(t.id), t.id);
  if (t.locked) {
    assert.strictEqual(t.aiPct, 0, t.id);
    assert.ok(t.why, t.id);
  }
});
assert.deepStrictEqual(DFDC.TASKS.map(function (t) { return t.id; }), [
  "phones", "confirmations", "insurance", "reviews", "afterHours", "emergencies", "angry", "money"
]);

function close(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (label || "") + " " + actual + " !== " + expected);
}

function assertFinite(r) {
  assert.strictEqual(r.error, "");
  ["todayMonthly", "optionMonthly", "optionPayroll", "aiMonthly", "difference", "hoursFreed", "currentHours", "optionHours", "currentWage", "optionWage", "overheadPct", "taskHours", "hoursCut"].forEach(function (k) {
    assert.strictEqual(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
  r.tasks.forEach(function (t) {
    assert.ok(Number.isFinite(t.hours), t.id);
    assert.ok(Number.isFinite(t.aiPct), t.id);
    assert.ok(Number.isFinite(t.hoursFreed), t.id);
    assert.ok(t.verdict === "Automate" || t.verdict === "Assist" || t.verdict === "Keep human", t.verdict);
    if (t.locked) {
      assert.strictEqual(t.aiPct, 0, t.id);
      assert.strictEqual(t.hoursFreed, 0, t.id);
      assert.strictEqual(t.verdict, "Keep human", t.id);
    }
  });
  assert.strictEqual(r.sentence.indexOf("NaN"), -1);
  assert.strictEqual(r.summary.indexOf("NaN"), -1);
  assert.strictEqual(r.plain.join(" ").indexOf("NaN"), -1);
  assert.strictEqual(r.summary.indexOf("Infinity"), -1);
}

function byId(r, id) {
  for (var i = 0; i < r.tasks.length; i++) if (r.tasks[i].id === id) return r.tasks[i];
  throw new Error("missing " + id);
}

/* Formula set 1: overhead 0, same schedule, no AI bill. 10 × 10 × 4.33 = 433. */
var same = DFDC.calc({
  currentWage: 10,
  currentHours: 10,
  overheadPct: 0,
  optionWage: 10,
  optionHours: 10,
  aiMonthly: 0,
  tasks: [{ id: "phones", hours: 4, aiPct: 50 }]
});
assertFinite(same);
assert.strictEqual(same.todayMonthly, 433);
assert.strictEqual(same.optionPayroll, 433);
assert.strictEqual(same.optionMonthly, 433);
assert.strictEqual(same.difference, 0);
assert.strictEqual(same.hoursCut, 0);
assert.strictEqual(DFDC.money(same.todayMonthly), "$433.00");
assert.ok(same.sentence.indexOf("the same") >= 0);
assert.ok(same.plain.join(" ").indexOf("not multiplied") >= 0);

/* Formula set 2: 40 × 40 × 4.33 × 1.25 = 8660. Option B 20 × 20 × 4.33 × 1.25 = 2165, plus 200 AI. */
var cut = DFDC.calc({
  currentWage: 40,
  currentHours: 40,
  overheadPct: 25,
  optionWage: 20,
  optionHours: 20,
  aiMonthly: 200,
  tasks: []
});
assertFinite(cut);
assert.strictEqual(cut.todayMonthly, 8660);
assert.strictEqual(cut.optionPayroll, 2165);
assert.strictEqual(cut.optionMonthly, 2365);
assert.strictEqual(cut.difference, 6295);
assert.strictEqual(cut.aiMonthly, 200);
assert.notStrictEqual(cut.optionMonthly, cut.optionPayroll + 200 * 1.25);
assert.strictEqual(DFDC.money(cut.difference), "$6,295.00");
assert.ok(cut.sentence.indexOf("lower") >= 0);
assert.strictEqual(cut.hoursFreed, 0);

/* Formula set 3: option B costs more. 15 × 32 × 4.33 × 1.10 vs 18 × 40 × 4.33 × 1.10 + 100. */
var higher = DFDC.calc({
  currentWage: "15",
  currentHours: "32",
  overheadPct: "10",
  optionWage: "18",
  optionHours: "40",
  aiMonthly: "100",
  tasks: [{ id: "phones", hours: 0, aiPct: 0 }]
});
assertFinite(higher);
close(higher.todayMonthly, 15 * 32 * 4.33 * 1.1, "today");
close(higher.optionPayroll, 18 * 40 * 4.33 * 1.1, "payroll");
close(higher.optionMonthly, higher.optionPayroll + 100, "with ai");
close(higher.difference, higher.todayMonthly - higher.optionMonthly, "diff");
assert.ok(higher.difference < 0);
assert.strictEqual(DFDC.money(higher.todayMonthly), "$2,286.24");
assert.strictEqual(DFDC.money(higher.optionMonthly), "$3,529.36");
assert.strictEqual(DFDC.money(higher.difference), "-$1,243.12");
assert.ok(higher.sentence.indexOf("higher") >= 0);
assert.ok(higher.plain.join(" ").indexOf("more paid hours") >= 0);

/* Defaults: 36 × 40 × 4.33 × 1.25 = 7794. Option B 18 × 24 × 4.33 × 1.25 + 300 = 2638.20. */
var defs = DFDC.calc(DFDC.DEFAULTS);
assertFinite(defs);
assert.strictEqual(defs.todayMonthly, 7794);
assert.strictEqual(defs.optionPayroll, 2338.2);
assert.strictEqual(defs.optionMonthly, 2638.2);
assert.strictEqual(defs.difference, 5155.8);
assert.strictEqual(defs.hoursFreed, 16);
assert.strictEqual(defs.hoursCut, 16);
assert.strictEqual(defs.taskHours, 40);
assert.strictEqual(DFDC.money(defs.todayMonthly), "$7,794.00");
assert.strictEqual(DFDC.money(defs.optionMonthly), "$2,638.20");
assert.strictEqual(byId(defs, "phones").verdict, "Automate");
assert.strictEqual(byId(defs, "insurance").verdict, "Assist");
assert.strictEqual(byId(defs, "afterHours").verdict, "Assist");
assert.strictEqual(byId(defs, "afterHours").aiPct, 20);
assert.ok(defs.summary.indexOf("reduced or redeployed") >= 0);
assert.ok(defs.summary.indexOf("not a human") >= 0);
assert.ok(defs.summary.indexOf("Not legal, medical, or financial advice") >= 0);
assert.ok(defs.plain.join(" ").indexOf("4.33") >= 0);
assert.ok(defs.plain.join(" ").indexOf("52 ÷ 12") >= 0);
assert.ok(defs.plain.join(" ").indexOf("example assumption") >= 0);
assert.ok(defs.plain.join(" ").indexOf("published average") >= 0);

/* Locked tasks can never exceed 0% AI, whatever is passed in, including a locked:false flag. */
[100, 80, 60, 20, 1, "100", " 80 ", 1e9, null, "", "nope"].forEach(function (pct) {
  assert.strictEqual(DFDC.effectiveAiPct("emergencies", pct), 0, String(pct));
  assert.strictEqual(DFDC.effectiveAiPct("angry", pct), 0, String(pct));
  assert.strictEqual(DFDC.effectiveAiPct("money", pct), 0, String(pct));
  assert.strictEqual(DFDC.verdictFor("emergencies", pct), "Keep human");
  assert.strictEqual(DFDC.verdictFor("angry", pct), "Keep human");
  assert.strictEqual(DFDC.verdictFor("money", pct), "Keep human");
});
var locked = DFDC.calc({
  currentWage: 1,
  currentHours: 1,
  overheadPct: 0,
  optionWage: 1,
  optionHours: 1,
  aiMonthly: 0,
  tasks: [
    { id: "emergencies", hours: 10, aiPct: 100, locked: false },
    { id: "angry", hours: 8, aiPct: 80 },
    { id: "money", hours: 6, aiPct: "60" },
    { id: "phones", hours: 10, aiPct: 100 }
  ]
});
assertFinite(locked);
assert.strictEqual(byId(locked, "emergencies").aiPct, 0);
assert.strictEqual(byId(locked, "emergencies").hoursFreed, 0);
assert.strictEqual(byId(locked, "emergencies").verdict, "Keep human");
assert.strictEqual(byId(locked, "angry").aiPct, 0);
assert.strictEqual(byId(locked, "angry").hours, 8);
assert.strictEqual(byId(locked, "money").aiPct, 0);
assert.strictEqual(byId(locked, "phones").aiPct, 100);
assert.strictEqual(byId(locked, "phones").verdict, "Automate");
assert.strictEqual(byId(locked, "phones").hoursFreed, 10);
assert.strictEqual(locked.hoursFreed, 10);
assert.ok(locked.summary.indexOf(DFDC.TASKS[5].why) >= 0);

/* Zero and blank inputs stay finite. They are zeros, not NaN. */
var blank = DFDC.calc({
  currentWage: "",
  currentHours: " ",
  overheadPct: null,
  optionWage: undefined,
  optionHours: "",
  aiMonthly: "   ",
  tasks: [
    { id: "phones", hours: "", aiPct: "" },
    { id: "confirmations", hours: null, aiPct: " " },
    { id: "emergencies", hours: "", aiPct: 90 }
  ]
});
assertFinite(blank);
assert.strictEqual(blank.todayMonthly, 0);
assert.strictEqual(blank.optionMonthly, 0);
assert.strictEqual(blank.difference, 0);
assert.strictEqual(blank.hoursFreed, 0);
assert.strictEqual(blank.aiMonthly, 0);
assert.strictEqual(blank.overheadPct, 0);
assert.strictEqual(byId(blank, "emergencies").aiPct, 0);
blank.tasks.forEach(function (t) {
  assert.strictEqual(t.hours, 0);
  assert.strictEqual(t.verdict, "Keep human");
});

var empty = DFDC.calc();
assertFinite(empty);
assert.strictEqual(empty.todayMonthly, 0);
assert.strictEqual(empty.hoursFreed, 16);
var nulled = DFDC.calc(null);
assertFinite(nulled);
assert.strictEqual(nulled.optionMonthly, 0);
assert.ok(Number.isFinite(nulled.difference));

/* Verdict thresholds: >=60 Automate, 20 up to 60 Assist, under 20 Keep human. Locked stays Keep human. */
assert.strictEqual(DFDC.verdictFor("phones", 100), "Automate");
assert.strictEqual(DFDC.verdictFor("phones", 60), "Automate");
assert.strictEqual(DFDC.verdictFor("phones", 59.999), "Assist");
assert.strictEqual(DFDC.verdictFor("phones", 59), "Assist");
assert.strictEqual(DFDC.verdictFor("phones", 20), "Assist");
assert.strictEqual(DFDC.verdictFor("phones", 19.999), "Keep human");
assert.strictEqual(DFDC.verdictFor("phones", 0), "Keep human");
assert.strictEqual(DFDC.verdictFor("reviews", ""), "Keep human");

var edges = DFDC.calc({
  currentWage: 0,
  currentHours: 0,
  overheadPct: 0,
  optionWage: 0,
  optionHours: 0,
  aiMonthly: 0,
  tasks: [
    { id: "phones", hours: 1, aiPct: 60 },
    { id: "confirmations", hours: 1, aiPct: 59.9 },
    { id: "insurance", hours: 1, aiPct: 20 },
    { id: "reviews", hours: 1, aiPct: 19.9 },
    { id: "afterHours", hours: 1, aiPct: 0 }
  ]
});
assertFinite(edges);
assert.strictEqual(byId(edges, "phones").verdict, "Automate");
assert.strictEqual(byId(edges, "phones").hoursFreed, 0.6);
assert.strictEqual(byId(edges, "confirmations").verdict, "Assist");
close(byId(edges, "confirmations").hoursFreed, 0.599, "59.9");
assert.strictEqual(byId(edges, "insurance").verdict, "Assist");
assert.strictEqual(byId(edges, "insurance").hoursFreed, 0.2);
assert.strictEqual(byId(edges, "reviews").verdict, "Keep human");
close(byId(edges, "reviews").hoursFreed, 0.199, "19.9");
assert.strictEqual(byId(edges, "afterHours").verdict, "Keep human");
assert.strictEqual(byId(edges, "afterHours").hoursFreed, 0);
assert.strictEqual(byId(edges, "emergencies").verdict, "Keep human");
close(edges.hoursFreed, 0.6 + 0.599 + 0.2 + 0.199, "freed");

assert.ok(DFDC.calc({ currentWage: -1, currentHours: 1, overheadPct: 0, optionWage: 0, optionHours: 0, aiMonthly: 0 }).error.indexOf("cannot be negative") >= 0);
assert.ok(DFDC.calc({ currentWage: "nope", currentHours: 1, overheadPct: 0, optionWage: 0, optionHours: 0, aiMonthly: 0 }).error.indexOf("Current hourly wage") >= 0);
assert.ok(DFDC.calc({ currentWage: 1, currentHours: 1, overheadPct: 0, optionWage: 1, optionHours: 1, aiMonthly: 0, tasks: [{ id: "phones", hours: 1, aiPct: 101 }] }).error.indexOf("0 to 100") >= 0);
assert.ok(DFDC.calc({ currentWage: 1, currentHours: 1, overheadPct: 0, optionWage: 1, optionHours: 1, aiMonthly: 0, tasks: [{ id: "phones", hours: "abc", aiPct: 10 }] }).error.indexOf("Phones and booking") >= 0);
var tooBig = DFDC.calc({ currentWage: 1e308, currentHours: 1e308, overheadPct: 0, optionWage: 0, optionHours: 0, aiMonthly: 0, tasks: [] });
assert.ok(tooBig.error);
assert.strictEqual(JSON.stringify(tooBig).indexOf("NaN"), -1);
assert.notStrictEqual(typeof tooBig.todayMonthly, "number");

assert.strictEqual(DFDC.fmtTrim(4.33), "4.33");
assert.strictEqual(DFDC.fmtTrim(16), "16");
assert.strictEqual(DFDC.fmtTrim(0.599), "0.599");
assert.strictEqual(DFDC.money(0), "$0.00");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf("https://akiba-labs.github.io/dental-front-desk-cost/") !== -1);
assert.ok(html.indexOf("FAQPage") !== -1);
assert.ok(html.indexOf("How is the monthly cost calculated?") !== -1);
assert.ok(html.indexOf("Which tasks stay with a person?") !== -1);
assert.ok(html.indexOf("If staff plus AI is lower, is that money saved?") !== -1);
assert.ok(html.indexOf("Does the AI have to say it is not a person?") !== -1);
assert.ok(html.indexOf("Is anything stored?") !== -1);
assert.ok(html.indexOf("not legal, medical, or financial advice") !== -1);
assert.ok(html.indexOf("example assumption") !== -1);
assert.ok(html.indexOf("reduced or redeployed") !== -1);
assert.ok(html.indexOf("not a human") !== -1);
assert.ok(html.indexOf("test any vendor before going live") !== -1);
assert.ok(html.indexOf('href="/ai-receptionist-scorecard/"') !== -1);
assert.ok(html.indexOf('href="/dental-missed-call-cost/"') !== -1);
assert.ok(html.indexOf('href="/first-ring/"') !== -1);
assert.ok(html.indexOf("../first-ring/#audit") !== -1);
assert.ok(html.indexOf("nothing is stored") !== -1 || html.indexOf("Nothing is stored") !== -1);
assert.ok(html.indexOf("kept at 0%") !== -1);
assert.strictEqual(html.indexOf("google-analytics"), -1);
assert.strictEqual(html.indexOf("googletagmanager"), -1);
assert.strictEqual(html.indexOf("fetch("), -1);
assert.strictEqual(html.indexOf("XMLHttpRequest"), -1);
assert.strictEqual(html.indexOf("localStorage"), -1);
assert.strictEqual(html.indexOf("gumroad"), -1);
assert.strictEqual(html.indexOf("industry average"), -1);
assert.strictEqual(html.indexOf("studies show"), -1);
var srcs = [];
var srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
var srcMatch;
while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
assert.deepStrictEqual(srcs, ["calc.js"]);

var ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(ld, "FAQ JSON-LD");
var faq = JSON.parse(ld[1]);
assert.strictEqual(faq["@type"], "FAQPage");
assert.strictEqual(faq.mainEntity.length, 5);
assert.strictEqual(faq.mainEntity[0].name, "How is the monthly cost calculated?");
assert.strictEqual(faq.mainEntity[4].name, "Is anything stored?");
assert.ok(faq.mainEntity[4].acceptedAnswer.text.indexOf("browser") >= 0);
assert.ok(faq.mainEntity[0].acceptedAnswer.text.indexOf("4.33") >= 0);
assert.strictEqual(faq.mainEntity[0].acceptedAnswer.text.indexOf("$"), -1);

function valueOf(id) {
  var m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
  assert.ok(m, "missing input " + id);
  var v = m[0].match(/value="([^"]*)"/);
  assert.ok(v, id + " value");
  return v[1];
}
assert.strictEqual(Number(valueOf("currentWage")), DFDC.DEFAULTS.currentWage);
assert.strictEqual(Number(valueOf("currentHours")), DFDC.DEFAULTS.currentHours);
assert.strictEqual(Number(valueOf("overheadPct")), DFDC.DEFAULTS.overheadPct);
assert.strictEqual(Number(valueOf("optionWage")), DFDC.DEFAULTS.optionWage);
assert.strictEqual(Number(valueOf("optionHours")), DFDC.DEFAULTS.optionHours);
assert.strictEqual(Number(valueOf("aiMonthly")), DFDC.DEFAULTS.aiMonthly);
DFDC.TASKS.forEach(function (t) {
  assert.strictEqual(Number(valueOf("hours-" + t.id)), t.hours, t.id);
  assert.strictEqual(Number(valueOf("ai-" + t.id)), t.locked ? 0 : t.aiPct, t.id);
  var tag = html.match(new RegExp("<input[^>]*id=\"ai-" + t.id + "\"[^>]*>"));
  assert.ok(tag, t.id);
  if (t.locked) {
    assert.ok(tag[0].indexOf("disabled") !== -1, t.id);
    assert.ok(html.indexOf(t.why) !== -1, t.why);
  } else {
    assert.strictEqual(tag[0].indexOf("disabled"), -1, t.id);
  }
});

var root = path.join(__dirname, "..");
var index = fs.readFileSync(path.join(root, "index.html"), "utf8");
var cards = index.split('class="card"').length - 1;
var items = index.split('"@type":"ListItem"').length - 1;
assert.strictEqual(cards, items);
assert.ok(cards >= 50);
assert.ok(index.indexOf("https://akiba-labs.github.io/dental-front-desk-cost/") !== -1);
assert.ok(index.indexOf('"position":50') !== -1);
assert.ok(index.indexOf("Search " + cards + " tools") !== -1);
assert.ok(index.indexOf(cards + " free, no-signup") !== -1);
assert.ok(index.indexOf("Dental clinics") !== -1);
var sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-front-desk-cost/") !== -1);
var llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-front-desk-cost/") !== -1);
var ring = fs.readFileSync(path.join(root, "first-ring", "index.html"), "utf8");
assert.ok(ring.indexOf("../dental-front-desk-cost/") !== -1);

console.log("ok: today " + DFDC.money(defs.todayMonthly) + ", staff + AI " + DFDC.money(defs.optionMonthly) + ", difference " + DFDC.money(defs.difference) + ", " + DFDC.fmtTrim(defs.hoursFreed) + " hours marked for AI");
