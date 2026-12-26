/* Math checks for the dental missed-call cost calculator.
   Run: node dental-missed-call-cost/test_calc.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var DMCC = require("./calc.js");

assert.strictEqual(DMCC.RANGE, 0.25);
assert.strictEqual(DMCC.DEFAULTS.mode, "daily");
assert.strictEqual(DMCC.DEFAULTS.callsPerDay, 20);
assert.strictEqual(DMCC.DEFAULTS.daysPerWeek, 5);
assert.strictEqual(DMCC.DEFAULTS.weeksPerMonth, 4.33);
assert.strictEqual(DMCC.DEFAULTS.unansweredPct, 25);
assert.strictEqual(DMCC.DEFAULTS.missedCallsPerMonth, 100);
assert.strictEqual(DMCC.DEFAULTS.afterHoursSharePct, 50);
assert.strictEqual(DMCC.DEFAULTS.newPatientPct, 30);
assert.strictEqual(DMCC.DEFAULTS.bookingRatePct, 50);
assert.strictEqual(DMCC.DEFAULTS.patientValue, 500);
assert.strictEqual(DMCC.DEFAULTS.currency, "USD");

function close(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (label || "") + " " + actual + " !== " + expected);
}

/* Exact daily case: 10 × 4 × 5 × 50% unanswered, then 50% new × 50% book × $1,000. */
var exact = DMCC.calc({
  mode: "daily",
  callsPerDay: 10,
  daysPerWeek: 4,
  weeksPerMonth: 5,
  unansweredPct: 50,
  missedCallsPerMonth: "nope",
  afterHoursSharePct: 50,
  newPatientPct: 50,
  bookingRatePct: 50,
  patientValue: 1000,
  currency: "USD"
});
assert.strictEqual(exact.error, "");
assert.strictEqual(exact.callsPerMonth, 200);
assert.strictEqual(exact.missedPerMonth, 100);
assert.strictEqual(exact.newPatientCalls, 50);
assert.strictEqual(exact.missedNewPatients, 25);
assert.strictEqual(exact.lostRevenue, 25000);
assert.strictEqual(exact.lowBookingPct, 37.5);
assert.strictEqual(exact.highBookingPct, 62.5);
assert.strictEqual(exact.highClamped, false);
assert.strictEqual(exact.lowPatients, 18.75);
assert.strictEqual(exact.highPatients, 31.25);
assert.strictEqual(exact.lowRevenue, 18750);
assert.strictEqual(exact.highRevenue, 31250);
assert.strictEqual(exact.afterHoursPatients, 12.5);
assert.strictEqual(exact.afterHoursRevenue, 12500);
assert.strictEqual(exact.afterHoursLowRevenue, 9375);
assert.strictEqual(exact.afterHoursHighRevenue, 15625);
assert.strictEqual(exact.lostRevenueYear, 300000);
assert.ok(exact.plain[0].indexOf("10") >= 0);
assert.ok(exact.plain.join(" ").indexOf("25% below") >= 0);
assert.ok(exact.plain.join(" ").indexOf("example assumption") >= 0);

/* Missed-call mode ignores the daily fields, including an out-of-range unanswered percent. */
var missed = DMCC.calc({
  mode: "missed",
  missedCallsPerMonth: 200,
  callsPerDay: "",
  daysPerWeek: "nope",
  weeksPerMonth: -1,
  unansweredPct: 999,
  afterHoursSharePct: 50,
  newPatientPct: 50,
  bookingRatePct: 50,
  patientValue: 1000,
  currency: "usd"
});
assert.strictEqual(missed.error, "");
assert.strictEqual(missed.mode, "missed");
assert.strictEqual(missed.currency, "USD");
assert.strictEqual(missed.callsPerMonth, null);
assert.strictEqual(missed.unansweredPct, null);
assert.strictEqual(missed.missedNewPatients, 50);
assert.strictEqual(missed.lostRevenue, 50000);
assert.strictEqual(missed.lowPatients, 37.5);
assert.strictEqual(missed.highPatients, 62.5);
assert.ok(missed.plain[0].indexOf("not applied again") >= 0);

/* +/-25% stops at 100. 90% → 67.5% and 100%, not 112.5%. */
var cap = DMCC.calc({
  mode: "missed",
  missedCallsPerMonth: 100,
  afterHoursSharePct: 0,
  newPatientPct: 100,
  bookingRatePct: 90,
  patientValue: 10,
  currency: "USD"
});
assert.strictEqual(cap.error, "");
assert.strictEqual(cap.lowBookingPct, 67.5);
assert.strictEqual(cap.highBookingPct, 100);
assert.strictEqual(cap.highClamped, true);
assert.strictEqual(cap.missedNewPatients, 90);
assert.strictEqual(cap.lowPatients, 67.5);
assert.strictEqual(cap.highPatients, 100);
assert.strictEqual(cap.highRevenue, 1000);
assert.strictEqual(cap.afterHoursPatients, 0);
assert.strictEqual(cap.afterHoursRevenue, 0);
assert.ok(cap.plain.join(" ").indexOf("stopped at 100%") >= 0);

/* 80% × 1.25 is exactly 100, so the high end is not described as clamped. */
var edge = DMCC.calc({
  mode: "missed",
  missedCallsPerMonth: 100,
  afterHoursSharePct: 100,
  newPatientPct: 100,
  bookingRatePct: 80,
  patientValue: 10
});
assert.strictEqual(edge.highBookingPct, 100);
assert.strictEqual(edge.highClamped, false);
assert.strictEqual(edge.afterHoursPatients, edge.missedNewPatients);
assert.strictEqual(edge.afterHoursRevenue, edge.lostRevenue);

/* A zero booking rate is a real zero, not an error. */
var zeroBook = DMCC.calc({
  mode: "missed",
  missedCallsPerMonth: 40,
  afterHoursSharePct: 25,
  newPatientPct: 50,
  bookingRatePct: 0,
  patientValue: 800
});
assert.strictEqual(zeroBook.error, "");
assert.strictEqual(zeroBook.missedNewPatients, 0);
assert.strictEqual(zeroBook.lowPatients, 0);
assert.strictEqual(zeroBook.highPatients, 0);
assert.strictEqual(zeroBook.lostRevenue, 0);
assert.strictEqual(zeroBook.afterHoursRevenue, 0);

/* Defaults: 20 × 5 × 4.33 × 25% × 30% × 50% × $500, after-hours half of that. */
var defs = DMCC.calc(DMCC.DEFAULTS);
assert.strictEqual(defs.error, "");
var calls = 20 * 5 * 4.33;
var missedCalls = calls * 0.25;
var patients = missedCalls * 0.30 * 0.50;
close(defs.callsPerMonth, calls, "calls");
close(defs.missedPerMonth, missedCalls, "missed");
close(defs.missedNewPatients, patients, "patients");
close(defs.lostRevenue, patients * 500, "revenue");
close(defs.lowPatients, missedCalls * 0.30 * 0.375, "low patients");
close(defs.highPatients, missedCalls * 0.30 * 0.625, "high patients");
close(defs.lowRevenue, defs.lowPatients * 500, "low revenue");
close(defs.highRevenue, defs.highPatients * 500, "high revenue");
close(defs.afterHoursPatients, patients * 0.5, "after hours patients");
close(defs.afterHoursRevenue, patients * 500 * 0.5, "after hours revenue");
assert.strictEqual(DMCC.fmt2(defs.missedNewPatients), "16.24");
assert.strictEqual(DMCC.money(defs.lostRevenue, "USD"), "$8,119");
assert.strictEqual(DMCC.money(defs.lowRevenue, "USD"), "$6,089");
assert.strictEqual(DMCC.money(defs.highRevenue, "USD"), "$10,148");
assert.ok(defs.plain.join(" ").indexOf("4.33") >= 0);
assert.ok(defs.plain.join(" ").indexOf("published average") >= 0);

assert.strictEqual(DMCC.fmt2(0), "0.00");
assert.strictEqual(DMCC.fmtTrim(4.33), "4.33");
assert.strictEqual(DMCC.fmtTrim(37.5), "37.5");
assert.strictEqual(DMCC.money(25000, "JPY"), "¥25,000");
assert.strictEqual(DMCC.money(1000, "ABC").replace(/\u00a0/g, " "), "ABC 1,000");
assert.strictEqual(DMCC.money(1000, "US$"), "1,000 US$");
assert.strictEqual(DMCC.money(500, ""), DMCC.money(500, "USD"));
assert.strictEqual(DMCC.money(500, "  usd  "), "$500");

assert.ok(DMCC.calc(null).error);
assert.ok(DMCC.calc().error);
assert.ok(DMCC.calc({ mode: "weekly" }).error);
assert.strictEqual(DMCC.calc({ mode: "missed", missedCallsPerMonth: -1, afterHoursSharePct: 0, newPatientPct: 0, bookingRatePct: 0, patientValue: 0 }).error.indexOf("cannot be negative") >= 0, true);
assert.strictEqual(DMCC.calc({ mode: "missed", missedCallsPerMonth: 1, afterHoursSharePct: 101, newPatientPct: 0, bookingRatePct: 0, patientValue: 0 }).error.indexOf("0 to 100") >= 0, true);
assert.strictEqual(DMCC.calc({ mode: "daily", callsPerDay: " ", daysPerWeek: 5, weeksPerMonth: 4.33, unansweredPct: 25, afterHoursSharePct: 50, newPatientPct: 30, bookingRatePct: 50, patientValue: 500 }).error.indexOf("Calls per day") >= 0, true);
assert.strictEqual(DMCC.calc({ mode: "missed", missedCallsPerMonth: 10, afterHoursSharePct: 10, newPatientPct: 10, bookingRatePct: 10, patientValue: 10, currency: "THIS CURRENCY NAME IS TOO LONG" }).error.indexOf("short currency") >= 0, true);

/* 0 and 100 are allowed percents. */
var bounds = DMCC.calc({
  mode: "missed",
  missedCallsPerMonth: 8,
  afterHoursSharePct: 100,
  newPatientPct: 0,
  bookingRatePct: 100,
  patientValue: 0
});
assert.strictEqual(bounds.error, "");
assert.strictEqual(bounds.missedNewPatients, 0);
assert.strictEqual(bounds.lostRevenue, 0);

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf("https://akiba-labs.github.io/dental-missed-call-cost/") !== -1);
assert.ok(html.indexOf("FAQPage") !== -1);
assert.ok(html.indexOf("How is the missed-call cost estimated?") !== -1);
assert.ok(html.indexOf("Is anything stored?") !== -1);
assert.ok(html.indexOf("not financial advice") !== -1);
assert.ok(html.indexOf("How to measure your real missed calls this week") !== -1);
assert.ok(html.indexOf("missed-call report") !== -1);
assert.ok(html.indexOf("voicemail") !== -1);
assert.ok(html.indexOf("tally sheet") !== -1);
assert.ok(html.indexOf("booked new patients") !== -1);
assert.ok(html.indexOf('href="/ai-receptionist-scorecard/"') !== -1);
assert.ok(html.indexOf('href="/dental-holiday-call-planner/"') !== -1);
assert.ok(html.indexOf('href="/dental-web-lead-response/"') !== -1);
assert.ok(html.indexOf('href="/first-ring/"') !== -1);
assert.ok(html.indexOf("example assumption") !== -1);
assert.ok(html.indexOf("nothing is stored") !== -1 || html.indexOf("Nothing is stored") !== -1);
assert.strictEqual(html.indexOf("google-analytics"), -1);
assert.strictEqual(html.indexOf("googletagmanager"), -1);
assert.strictEqual(html.indexOf("fetch("), -1);
assert.strictEqual(html.indexOf("XMLHttpRequest"), -1);
assert.strictEqual(html.indexOf("localStorage"), -1);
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
assert.strictEqual(faq.mainEntity.length, 2);
assert.strictEqual(faq.mainEntity[0].name, "How is the missed-call cost estimated?");
assert.strictEqual(faq.mainEntity[1].name, "Is anything stored?");
assert.ok(faq.mainEntity[1].acceptedAnswer.text.indexOf("browser") >= 0);
assert.ok(faq.mainEntity[0].acceptedAnswer.text.indexOf("25%") >= 0);

function valueOf(id) {
  var m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
  assert.ok(m, "missing input " + id);
  var v = m[0].match(/value="([^"]*)"/);
  assert.ok(v, id + " value");
  return v[1];
}
assert.strictEqual(Number(valueOf("callsPerDay")), DMCC.DEFAULTS.callsPerDay);
assert.strictEqual(Number(valueOf("daysPerWeek")), DMCC.DEFAULTS.daysPerWeek);
assert.strictEqual(Number(valueOf("weeksPerMonth")), DMCC.DEFAULTS.weeksPerMonth);
assert.strictEqual(Number(valueOf("unansweredPct")), DMCC.DEFAULTS.unansweredPct);
assert.strictEqual(Number(valueOf("missedCallsPerMonth")), DMCC.DEFAULTS.missedCallsPerMonth);
assert.strictEqual(Number(valueOf("afterHoursSharePct")), DMCC.DEFAULTS.afterHoursSharePct);
assert.strictEqual(Number(valueOf("newPatientPct")), DMCC.DEFAULTS.newPatientPct);
assert.strictEqual(Number(valueOf("bookingRatePct")), DMCC.DEFAULTS.bookingRatePct);
assert.strictEqual(Number(valueOf("patientValue")), DMCC.DEFAULTS.patientValue);
assert.strictEqual(valueOf("currency"), DMCC.DEFAULTS.currency);

var root = path.join(__dirname, "..");
var index = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.strictEqual(index.split('class="card"').length - 1, 58);
assert.strictEqual(index.split('"@type":"ListItem"').length - 1, 58);
assert.ok(index.indexOf("https://akiba-labs.github.io/dental-missed-call-cost/") !== -1);
assert.ok(index.indexOf('"position":48') !== -1);
assert.ok(index.indexOf("Search 58 tools") !== -1);
assert.ok(index.indexOf("58 free, no-signup") !== -1);
assert.ok(index.indexOf("all 47 prefectures") !== -1);
var sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-missed-call-cost/") !== -1);
var llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-missed-call-cost/") !== -1);

console.log("ok: " + DMCC.fmt2(defs.missedNewPatients) + " missed new patients, " + DMCC.money(defs.lowRevenue, "USD") + " to " + DMCC.money(defs.highRevenue, "USD"));
