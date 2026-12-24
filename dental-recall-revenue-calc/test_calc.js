/* Math checks for the dental hygiene recall and unfilled chair-time revenue calculator.
   Run: node --test dental-recall-revenue-calc/test_calc.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DRRC = require("./calc.js");

function close(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (label || "") + " " + actual + " !== " + expected);
}

function finiteResult(r) {
  assert.equal(r.error, "");
  const blob = JSON.stringify(r);
  assert.equal(blob.indexOf("NaN"), -1);
  assert.equal(blob.indexOf("Infinity"), -1);
  assert.equal(r.summary.indexOf("NaN"), -1);
  assert.equal(r.summary.indexOf("Infinity"), -1);
  assert.equal(r.plain.join(" ").indexOf("NaN"), -1);
  [
    "overduePool", "slotsPerMonth", "monthlyChairLost", "lowMonthlyChairLost", "highMonthlyChairLost",
    "annualChairLost", "incrementalRatePct", "recoveredPatients", "recoverableHygiene",
    "recoverableRestorative", "monthlyRecoverable", "lowMonthlyRecoverable", "highMonthlyRecoverable",
    "annualRecoverable", "lowAnnualRecoverable", "highAnnualRecoverable"
  ].forEach(function (k) {
    assert.equal(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
}

test("defaults and exported constants", () => {
  assert.equal(DRRC.RANGE, 0.25);
  assert.equal(DRRC.MONTHS_PER_YEAR, 12);
  assert.equal(DRRC.DEFAULTS.activePatients, 1500);
  assert.equal(DRRC.DEFAULTS.overduePct, 25);
  assert.equal(DRRC.DEFAULTS.hygieneChairs, 2);
  assert.equal(DRRC.DEFAULTS.unfilledSlotsPerWeek, 8);
  assert.equal(DRRC.DEFAULTS.weeksPerMonth, 4.33);
  assert.equal(DRRC.DEFAULTS.hygieneValue, 150);
  assert.equal(DRRC.DEFAULTS.convertPct, 30);
  assert.equal(DRRC.DEFAULTS.restorativeValue, 400);
  assert.equal(DRRC.DEFAULTS.currentRatePct, 20);
  assert.equal(DRRC.DEFAULTS.targetRatePct, 50);
  assert.equal(DRRC.SCRIPTS.length, 4);
  assert.deepEqual(DRRC.SCRIPTS.map((s) => s.id), ["touch1sms", "touch1email", "touch2sms", "touch3sms"]);
  DRRC.SCRIPTS.forEach(function (s) {
    assert.ok(s.text.indexOf("[Practice") !== -1 || s.text.indexOf("[Practice name]") !== -1);
    assert.equal(s.text.toLowerCase().indexOf("tooth"), -1);
    assert.equal(s.text.toLowerCase().indexOf("diagnos"), -1);
    assert.equal(s.text.toLowerCase().indexOf("insurance"), -1);
  });
  assert.ok(DRRC.SCRIPTS[0].text.indexOf("STOP") !== -1);
  assert.ok(DRRC.SCRIPTS[2].text.indexOf("No pressure") !== -1);
  assert.ok(DRRC.SCRIPTS[3].text.indexOf("opening") !== -1);
  assert.ok(DRRC.PRIVACY_NOTE.indexOf("opted in") !== -1);
  assert.ok(DRRC.PRIVACY_NOTE.indexOf("minimum necessary") !== -1);
});

test("defaults: chair-time, overdue pool, recoverable revenue, and range order", () => {
  const r = DRRC.calc(DRRC.DEFAULTS);
  finiteResult(r);
  assert.equal(r.overduePool, 375);
  close(r.slotsPerMonth, 8 * 4.33, "slots month");
  close(r.slotsPerChair, 4, "per chair");
  close(r.monthlyChairLost, 8 * 4.33 * 150, "chair month");
  close(r.annualChairLost, r.monthlyChairLost * 12, "chair year");
  close(r.lowMonthlyChairLost, r.monthlyChairLost * 0.75, "low chair");
  close(r.highMonthlyChairLost, r.monthlyChairLost * 1.25, "high chair");
  assert.ok(r.lowMonthlyChairLost <= r.monthlyChairLost);
  assert.ok(r.monthlyChairLost <= r.highMonthlyChairLost);
  assert.ok(r.lowAnnualChairLost <= r.annualChairLost);
  assert.ok(r.annualChairLost <= r.highAnnualChairLost);
  assert.equal(r.incrementalRatePct, 30);
  close(r.currentReactivated, 375 * 0.2, "current");
  close(r.targetReactivated, 375 * 0.5, "target");
  close(r.recoveredPatients, 375 * 0.3, "recovered");
  close(r.recoverableHygiene, r.recoveredPatients * 150, "hyg");
  close(r.recoverableRestorative, r.recoveredPatients * 0.3 * 400, "rest");
  close(r.monthlyRecoverable, r.recoverableHygiene + r.recoverableRestorative, "monthly rec");
  close(r.annualRecoverable, r.monthlyRecoverable * 12, "annual rec");
  close(r.lowIncrementalRatePct, 22.5, "low gap");
  close(r.highIncrementalRatePct, 37.5, "high gap");
  close(r.lowRecoveredPatients, 375 * 0.225, "low recovered");
  close(r.highRecoveredPatients, 375 * 0.375, "high recovered");
  assert.ok(r.lowMonthlyRecoverable <= r.monthlyRecoverable);
  assert.ok(r.monthlyRecoverable <= r.highMonthlyRecoverable);
  assert.ok(r.lowAnnualRecoverable <= r.annualRecoverable);
  assert.ok(r.annualRecoverable <= r.highAnnualRecoverable);
  assert.equal(DRRC.money(150), "$150.00");
  assert.equal(DRRC.fmt2(4.33), "4.33");
  assert.equal(DRRC.fmtTrim(30), "30");
  assert.ok(r.plain.join(" ").indexOf("25% down") !== -1);
  assert.ok(r.plain.join(" ").indexOf("example assumption") !== -1);
  assert.ok(r.plain.join(" ").indexOf("published average") !== -1);
  assert.ok(r.summary.indexOf("3-Touch Front-Desk Recall Script Pack") !== -1);
  assert.ok(r.summary.indexOf("Reply STOP to opt out") !== -1);
  assert.ok(r.summary.indexOf("not legal, financial, or HIPAA advice") !== -1);
});

test("0 overdue leaves recoverable at 0 and still counts unfilled chair time", () => {
  const r = DRRC.calc({
    activePatients: 1500,
    overduePct: 0,
    hygieneChairs: 2,
    unfilledSlotsPerWeek: 8,
    weeksPerMonth: 4.33,
    hygieneValue: 150,
    convertPct: 30,
    restorativeValue: 400,
    currentRatePct: 20,
    targetRatePct: 50
  });
  finiteResult(r);
  assert.equal(r.overduePool, 0);
  assert.equal(r.recoveredPatients, 0);
  assert.equal(r.monthlyRecoverable, 0);
  close(r.monthlyChairLost, 8 * 4.33 * 150, "chair still counted");
  assert.ok(r.sentence.indexOf("Unfilled hygiene chair time") !== -1);
});

test("0 unfilled slots leaves chair-time at 0 and still counts recoverable recall", () => {
  const r = DRRC.calc({
    activePatients: 100,
    overduePct: 50,
    hygieneChairs: 1,
    unfilledSlotsPerWeek: 0,
    weeksPerMonth: 4,
    hygieneValue: 100,
    convertPct: 50,
    restorativeValue: 200,
    currentRatePct: 10,
    targetRatePct: 30
  });
  finiteResult(r);
  assert.equal(r.overduePool, 50);
  assert.equal(r.monthlyChairLost, 0);
  assert.equal(r.lowMonthlyChairLost, 0);
  assert.equal(r.highMonthlyChairLost, 0);
  close(r.recoveredPatients, 10, "20% of 50");
  close(r.recoverableHygiene, 1000, "hyg");
  close(r.recoverableRestorative, 1000, "rest");
  close(r.monthlyRecoverable, 2000, "total");
  assert.equal(r.seatablePatients, 0);
  assert.ok(r.capacityNote.indexOf("Unfilled hygiene slots are 0") !== -1);
  assert.ok(r.sentence.indexOf("chair-time revenue lost is 0") !== -1);
});

test("all zeros is a real zero, not a divide-by-zero", () => {
  const r = DRRC.calc({
    activePatients: 0,
    overduePct: 0,
    hygieneChairs: 0,
    unfilledSlotsPerWeek: 0,
    weeksPerMonth: 0,
    hygieneValue: 0,
    convertPct: 0,
    restorativeValue: 0,
    currentRatePct: 0,
    targetRatePct: 0
  });
  finiteResult(r);
  assert.equal(r.overduePool, 0);
  assert.equal(r.monthlyChairLost, 0);
  assert.equal(r.monthlyRecoverable, 0);
  assert.equal(r.lowMonthlyRecoverable, 0);
  assert.equal(r.highMonthlyRecoverable, 0);
  assert.equal(r.slotsPerChair, null);
  assert.ok(r.plain.join(" ").indexOf("divided by zero") !== -1);
  assert.ok(r.summary.indexOf("not a number") !== -1);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("target below current yields 0 incremental recovery; high rate clamps at 100", () => {
  const below = DRRC.calc({
    activePatients: 200,
    overduePct: 10,
    hygieneChairs: 2,
    unfilledSlotsPerWeek: 4,
    weeksPerMonth: 4,
    hygieneValue: 120,
    convertPct: 25,
    restorativeValue: 300,
    currentRatePct: 40,
    targetRatePct: 20
  });
  finiteResult(below);
  assert.equal(below.incrementalRatePct, 0);
  assert.equal(below.recoveredPatients, 0);
  assert.equal(below.monthlyRecoverable, 0);
  assert.equal(below.lowMonthlyRecoverable, 0);
  assert.equal(below.highMonthlyRecoverable, 0);
  assert.ok(below.plain.join(" ").indexOf("below the current rate") !== -1);
  assert.ok(below.sentence.indexOf("incremental recoverable recall revenue is 0") !== -1);

  const same = DRRC.calc({
    activePatients: 200,
    overduePct: 10,
    hygieneChairs: 2,
    unfilledSlotsPerWeek: 4,
    weeksPerMonth: 4,
    hygieneValue: 120,
    convertPct: 25,
    restorativeValue: 300,
    currentRatePct: 40,
    targetRatePct: 40
  });
  finiteResult(same);
  assert.equal(same.incrementalRatePct, 0);
  assert.ok(same.plain.join(" ").indexOf("equals the current rate") !== -1);

  const clamped = DRRC.calc({
    activePatients: 100,
    overduePct: 100,
    hygieneChairs: 1,
    unfilledSlotsPerWeek: 10,
    weeksPerMonth: 4,
    hygieneValue: 100,
    convertPct: 0,
    restorativeValue: 0,
    currentRatePct: 0,
    targetRatePct: 90
  });
  finiteResult(clamped);
  assert.equal(clamped.incrementalRatePct, 90);
  close(clamped.lowIncrementalRatePct, 67.5, "low");
  assert.equal(clamped.highIncrementalRatePct, 100);
  assert.equal(clamped.highClamped, true);
  close(clamped.highRecoveredPatients, 100, "cannot exceed pool");
  assert.ok(clamped.plain.join(" ").indexOf("stopped at 100%") !== -1);
});

test("blank inputs are zeros; negatives and bad percents error", () => {
  const blank = DRRC.calc({
    activePatients: "",
    overduePct: " ",
    hygieneChairs: null,
    unfilledSlotsPerWeek: undefined,
    weeksPerMonth: "  ",
    hygieneValue: "",
    convertPct: "",
    restorativeValue: "",
    currentRatePct: "",
    targetRatePct: ""
  });
  finiteResult(blank);
  assert.equal(blank.monthlyChairLost, 0);
  assert.equal(blank.monthlyRecoverable, 0);

  const empty = DRRC.calc();
  finiteResult(empty);
  assert.equal(empty.weeksPerMonth, 4.33);
  assert.equal(empty.monthlyChairLost, 0);

  assert.ok(DRRC.calc({ activePatients: -1, overduePct: 0, hygieneChairs: 0, unfilledSlotsPerWeek: 0, hygieneValue: 0, convertPct: 0, restorativeValue: 0, currentRatePct: 0, targetRatePct: 0 }).error.indexOf("cannot be negative") !== -1);
  assert.ok(DRRC.calc({ activePatients: "nope", overduePct: 0, hygieneChairs: 0, unfilledSlotsPerWeek: 0, hygieneValue: 0, convertPct: 0, restorativeValue: 0, currentRatePct: 0, targetRatePct: 0 }).error.indexOf("Active patients") !== -1);
  assert.ok(DRRC.calc({ activePatients: 1, overduePct: 101, hygieneChairs: 0, unfilledSlotsPerWeek: 0, hygieneValue: 0, convertPct: 0, restorativeValue: 0, currentRatePct: 0, targetRatePct: 0 }).error.indexOf("0 to 100") !== -1);
  assert.ok(DRRC.calc({ activePatients: 1, overduePct: 10, hygieneChairs: 1, unfilledSlotsPerWeek: 1, hygieneValue: 1, convertPct: 10, restorativeValue: 1, currentRatePct: 10, targetRatePct: 101 }).error.indexOf("Target") !== -1);

  const tooBig = DRRC.calc({
    activePatients: 1e308,
    overduePct: 100,
    hygieneChairs: 1,
    unfilledSlotsPerWeek: 1e308,
    weeksPerMonth: 1e308,
    hygieneValue: 1e308,
    convertPct: 100,
    restorativeValue: 1e308,
    currentRatePct: 0,
    targetRatePct: 100
  });
  assert.ok(tooBig.error);
  assert.equal(JSON.stringify(tooBig).indexOf("NaN"), -1);
});

test("formatting helpers", () => {
  assert.equal(DRRC.money(0), "$0.00");
  assert.equal(DRRC.money(5196), "$5,196.00");
  assert.equal(DRRC.cents(1.239), 1.24);
  assert.equal(DRRC.fmt2(12.3), "12.30");
  assert.equal(DRRC.fmtTrim(12.3), "12.3");
  assert.equal(DRRC.fmtTrim(12), "12");
  assert.equal(DRRC.incrementalRate(20, 50), 30);
  assert.equal(DRRC.incrementalRate(50, 20), 0);
  assert.equal(DRRC.clampPct(-4), 0);
  assert.equal(DRRC.clampPct(140), 100);
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf("Dental Hygiene Recall") !== -1);
  assert.ok(html.indexOf("editable estimate") !== -1);
  assert.ok(html.indexOf("Copy summary") !== -1);
  assert.ok(html.indexOf("Copy Touch 1 SMS") !== -1);
  assert.ok(html.indexOf("Copy Touch 1 email") !== -1);
  assert.ok(html.indexOf("Copy Touch 2 SMS") !== -1);
  assert.ok(html.indexOf("Copy Touch 3 SMS") !== -1);
  assert.ok(html.indexOf("3-Touch Front-Desk Recall Script Pack") !== -1);
  assert.ok(html.indexOf("HIPAA / TCPA privacy note") !== -1);
  assert.ok(html.indexOf("minimum necessary") !== -1);
  assert.ok(html.indexOf("Not legal, financial, or HIPAA advice") !== -1);
  assert.ok(html.indexOf("user-entered estimates") !== -1);
  assert.ok(html.indexOf('href="../dental-missed-call-cost/"') !== -1);
  assert.ok(html.indexOf('href="../dental-front-desk-cost/"') !== -1);
  assert.ok(html.indexOf('href="../dental-insurance-check-cost/"') !== -1);
  assert.ok(html.indexOf('href="../ai-call-failure-audit/"') !== -1);
  assert.ok(html.indexOf('href="../first-ring/"') !== -1);
  assert.ok(html.indexOf("../first-ring/#audit") !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/og.png") !== -1);
  assert.ok(fs.existsSync(path.join(__dirname, "og.png")));
  assert.equal(html.indexOf("google-analytics"), -1);
  assert.equal(html.indexOf("googletagmanager"), -1);
  assert.equal(html.indexOf("fetch("), -1);
  assert.equal(html.indexOf("XMLHttpRequest"), -1);
  assert.equal(html.indexOf("localStorage"), -1);
  assert.equal(html.indexOf("vercel.app"), -1);
  assert.equal(html.indexOf("industry average"), -1);
  assert.equal(html.indexOf("studies show"), -1);
  assert.equal(html.indexOf("testimonial"), -1);

  const srcs = [];
  const srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
  let srcMatch;
  while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
  assert.deepEqual(srcs, ["calc.js"]);

  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ld, "JSON-LD");
  const data = JSON.parse(ld[1]);
  assert.ok(Array.isArray(data["@graph"]));
  const app = data["@graph"].find((n) => n["@type"] === "WebApplication");
  const faq = data["@graph"].find((n) => n["@type"] === "FAQPage");
  assert.ok(app);
  assert.equal(app.url, "https://akiba-labs.github.io/dental-recall-revenue-calc/");
  assert.equal(app.offers.price, "0");
  assert.ok(faq);
  assert.equal(faq.mainEntity.length, 5);
  assert.equal(faq.mainEntity[4].name, "Is anything stored?");
  assert.ok(faq.mainEntity[0].acceptedAnswer.text.indexOf("times 12") !== -1);

  function valueOf(id) {
    const m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
    assert.ok(m, "missing input " + id);
    const v = m[0].match(/value="([^"]*)"/);
    assert.ok(v, id + " value");
    return v[1];
  }
  assert.equal(Number(valueOf("activePatients")), DRRC.DEFAULTS.activePatients);
  assert.equal(Number(valueOf("overduePct")), DRRC.DEFAULTS.overduePct);
  assert.equal(Number(valueOf("hygieneChairs")), DRRC.DEFAULTS.hygieneChairs);
  assert.equal(Number(valueOf("unfilledSlotsPerWeek")), DRRC.DEFAULTS.unfilledSlotsPerWeek);
  assert.equal(Number(valueOf("weeksPerMonth")), DRRC.DEFAULTS.weeksPerMonth);
  assert.equal(Number(valueOf("hygieneValue")), DRRC.DEFAULTS.hygieneValue);
  assert.equal(Number(valueOf("convertPct")), DRRC.DEFAULTS.convertPct);
  assert.equal(Number(valueOf("restorativeValue")), DRRC.DEFAULTS.restorativeValue);
  assert.equal(Number(valueOf("currentRatePct")), DRRC.DEFAULTS.currentRatePct);
  assert.equal(Number(valueOf("targetRatePct")), DRRC.DEFAULTS.targetRatePct);

  DRRC.SCRIPTS.forEach(function (s) {
    assert.ok(html.indexOf(s.text.split("\n")[0]) !== -1, s.id);
  });

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 56);
  assert.ok(index.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/") !== -1);
  assert.ok(index.indexOf('"position":55') !== -1);
  assert.ok(index.indexOf("Search 56 tools") !== -1);
  assert.ok(index.indexOf("56 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/") !== -1);
  assert.ok(dentalSection.indexOf("Dental Hygiene Recall") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-recall-revenue-calc/") !== -1);
});
