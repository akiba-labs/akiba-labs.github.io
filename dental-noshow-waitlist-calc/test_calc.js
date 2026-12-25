/* Math checks for the dental no-show and cancellation waitlist calculator.
   Run: node --test dental-noshow-waitlist-calc/test_calc.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DNWC = require("./calc.js");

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
    "combinedPct", "appointmentValue", "monthlyOpenings", "monthlyLost", "lowMonthlyLost", "highMonthlyLost",
    "annualLost", "monthlyHours", "lowMonthlyHours", "highMonthlyHours", "annualHours",
    "incrementalFillPct", "incrementalFilled", "monthlyRecoverable", "lowMonthlyRecoverable",
    "highMonthlyRecoverable", "annualRecoverable", "lowAnnualRecoverable", "highAnnualRecoverable",
    "monthlyLabor"
  ].forEach(function (k) {
    assert.equal(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
}

test("defaults and exported constants", () => {
  assert.equal(DNWC.RANGE, 0.25);
  assert.equal(DNWC.MONTHS_PER_YEAR, 12);
  assert.equal(DNWC.DEFAULTS.weeklyAppointments, 80);
  assert.equal(DNWC.DEFAULTS.noShowPct, 8);
  assert.equal(DNWC.DEFAULTS.shortNoticePct, 5);
  assert.equal(DNWC.DEFAULTS.avgValue, 200);
  assert.equal(DNWC.DEFAULTS.useMix, false);
  assert.equal(DNWC.DEFAULTS.hygieneSharePct, 60);
  assert.equal(DNWC.DEFAULTS.hygieneValue, 150);
  assert.equal(DNWC.DEFAULTS.restorativeValue, 275);
  assert.equal(DNWC.DEFAULTS.waitlistMinutes, 8);
  assert.equal(DNWC.DEFAULTS.manualFillPct, 30);
  assert.equal(DNWC.DEFAULTS.hourlyWage, 22);
  assert.equal(DNWC.DEFAULTS.autoFillPct, 55);
  assert.equal(DNWC.DEFAULTS.weeksPerMonth, 4.33);
  assert.equal(DNWC.SCRIPTS.length, 3);
  assert.deepEqual(DNWC.SCRIPTS.map((s) => s.id), ["smsSameDay", "smsNextDay", "smsShortWindow"]);
  DNWC.SCRIPTS.forEach(function (s) {
    assert.ok(s.text.indexOf("[Practice") !== -1 || s.text.indexOf("[Practice name]") !== -1);
    assert.equal(s.text.toLowerCase().indexOf("tooth"), -1);
    assert.equal(s.text.toLowerCase().indexOf("diagnos"), -1);
    assert.equal(s.text.toLowerCase().indexOf("insurance"), -1);
    assert.ok(s.text.indexOf("STOP") !== -1);
  });
  assert.ok(DNWC.RUNBOOK.indexOf("Covering person") !== -1);
  assert.ok(DNWC.RUNBOOK.indexOf("Waitlist") !== -1);
  assert.ok(DNWC.RUNBOOK.indexOf("Confirmations") !== -1);
  assert.ok(DNWC.PRIVACY_NOTE.indexOf("opted in") !== -1);
  assert.ok(DNWC.PRIVACY_NOTE.indexOf("minimum necessary") !== -1);
});

test("defaults: lost revenue, waitlist hours, recoverable fill, and range order", () => {
  const r = DNWC.calc(DNWC.DEFAULTS);
  finiteResult(r);
  assert.equal(r.combinedPct, 13);
  close(r.weeklyOpenings, 80 * 0.13, "weekly openings");
  close(r.monthlyOpenings, 80 * 0.13 * 4.33, "monthly openings");
  close(r.appointmentValue, 200, "value");
  close(r.monthlyLost, r.monthlyOpenings * 200, "lost month");
  close(r.annualLost, r.monthlyLost * 12, "lost year");
  close(r.lowMonthlyLost, 80 * 0.0975 * 4.33 * 200, "low lost");
  close(r.highMonthlyLost, 80 * 0.1625 * 4.33 * 200, "high lost");
  assert.ok(r.lowMonthlyLost <= r.monthlyLost);
  assert.ok(r.monthlyLost <= r.highMonthlyLost);
  assert.ok(r.lowAnnualLost <= r.annualLost);
  assert.ok(r.annualLost <= r.highAnnualLost);
  close(r.monthlyHours, r.monthlyOpenings * 8 / 60, "hours");
  close(r.annualHours, r.monthlyHours * 12, "hours year");
  close(r.lowMonthlyHours, r.monthlyHours * 0.75, "low hours");
  close(r.highMonthlyHours, r.monthlyHours * 1.25, "high hours");
  close(r.monthlyLabor, r.monthlyHours * 22, "labor");
  assert.equal(r.incrementalFillPct, 25);
  close(r.monthlyManualFilled, r.monthlyOpenings * 0.3, "manual filled");
  close(r.monthlyAutoFilled, r.monthlyOpenings * 0.55, "auto filled");
  close(r.incrementalFilled, r.monthlyOpenings * 0.25, "incremental filled");
  close(r.monthlyRecoverable, r.incrementalFilled * 200, "recoverable");
  close(r.annualRecoverable, r.monthlyRecoverable * 12, "recoverable year");
  close(r.lowIncrementalFillPct, 18.75, "low gap");
  close(r.highIncrementalFillPct, 31.25, "high gap");
  assert.ok(r.lowMonthlyRecoverable <= r.monthlyRecoverable);
  assert.ok(r.monthlyRecoverable <= r.highMonthlyRecoverable);
  assert.ok(r.lowAnnualRecoverable <= r.annualRecoverable);
  assert.ok(r.annualRecoverable <= r.highAnnualRecoverable);
  assert.equal(DNWC.money(200), "$200.00");
  assert.equal(DNWC.fmt2(4.33), "4.33");
  assert.equal(DNWC.fmtTrim(25), "25");
  assert.ok(r.plain.join(" ").indexOf("25% down") !== -1);
  assert.ok(r.plain.join(" ").indexOf("High combined rate = 16.25%") !== -1);
  assert.ok(r.plain.join(" ").indexOf("High incremental fill rate = 31.25%") !== -1);
  assert.ok(r.plain.join(" ").indexOf("example assumption") !== -1);
  assert.ok(r.plain.join(" ").indexOf("industry no-show rate") !== -1);
  assert.ok(r.summary.indexOf("Front-Desk PTO / Out-of-Office Phone & Cancellation Runbook") !== -1);
  assert.ok(r.summary.indexOf("Reply STOP to opt out") !== -1);
  assert.ok(r.summary.indexOf("not legal, financial, or HIPAA advice") !== -1);
});

test("hygiene / restorative mix replaces the single average value", () => {
  const r = DNWC.calc({
    weeklyAppointments: 80,
    noShowPct: 8,
    shortNoticePct: 5,
    avgValue: 200,
    useMix: true,
    hygieneSharePct: 60,
    hygieneValue: 150,
    restorativeValue: 275,
    waitlistMinutes: 8,
    manualFillPct: 30,
    hourlyWage: 22,
    autoFillPct: 55,
    weeksPerMonth: 4.33
  });
  finiteResult(r);
  close(r.appointmentValue, 0.6 * 150 + 0.4 * 275, "blend");
  close(DNWC.blendedValue(60, 150, 275), 200, "blend helper 200");
  close(r.monthlyLost, r.monthlyOpenings * r.appointmentValue, "lost uses blend");
  close(r.monthlyRecoverable, r.incrementalFilled * r.appointmentValue, "rec uses blend");
  assert.ok(r.plain.join(" ").indexOf("mix is on") !== -1);
});

test("zero appointments leaves every output at 0", () => {
  const r = DNWC.calc({
    weeklyAppointments: 0,
    noShowPct: 8,
    shortNoticePct: 5,
    avgValue: 200,
    waitlistMinutes: 8,
    manualFillPct: 30,
    hourlyWage: 22,
    autoFillPct: 55,
    weeksPerMonth: 4.33
  });
  finiteResult(r);
  assert.equal(r.weeklyOpenings, 0);
  assert.equal(r.monthlyOpenings, 0);
  assert.equal(r.monthlyLost, 0);
  assert.equal(r.annualLost, 0);
  assert.equal(r.monthlyHours, 0);
  assert.equal(r.monthlyRecoverable, 0);
  assert.equal(r.lowMonthlyLost, 0);
  assert.equal(r.highMonthlyLost, 0);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("0% no-show and 0% short-notice leave lost revenue, hours, and recoverable at 0", () => {
  const r = DNWC.calc({
    weeklyAppointments: 80,
    noShowPct: 0,
    shortNoticePct: 0,
    avgValue: 200,
    waitlistMinutes: 8,
    manualFillPct: 30,
    hourlyWage: 22,
    autoFillPct: 55,
    weeksPerMonth: 4.33
  });
  finiteResult(r);
  assert.equal(r.combinedPct, 0);
  assert.equal(r.monthlyOpenings, 0);
  assert.equal(r.monthlyLost, 0);
  assert.equal(r.monthlyHours, 0);
  assert.equal(r.monthlyRecoverable, 0);
  assert.equal(r.lowMonthlyRecoverable, 0);
  assert.equal(r.highMonthlyRecoverable, 0);
});

test("0% fill rates and automated below manual yield 0 incremental recovery", () => {
  const zeroFill = DNWC.calc({
    weeklyAppointments: 40,
    noShowPct: 10,
    shortNoticePct: 10,
    avgValue: 100,
    waitlistMinutes: 6,
    manualFillPct: 0,
    hourlyWage: 20,
    autoFillPct: 0,
    weeksPerMonth: 4
  });
  finiteResult(zeroFill);
  close(zeroFill.monthlyOpenings, 40 * 0.2 * 4, "openings");
  close(zeroFill.monthlyLost, zeroFill.monthlyOpenings * 100, "lost still counted");
  assert.equal(zeroFill.incrementalFillPct, 0);
  assert.equal(zeroFill.monthlyRecoverable, 0);

  const below = DNWC.calc({
    weeklyAppointments: 40,
    noShowPct: 10,
    shortNoticePct: 10,
    avgValue: 100,
    waitlistMinutes: 6,
    manualFillPct: 40,
    hourlyWage: 20,
    autoFillPct: 20,
    weeksPerMonth: 4
  });
  finiteResult(below);
  assert.equal(below.incrementalFillPct, 0);
  assert.equal(below.monthlyRecoverable, 0);
  assert.equal(below.lowMonthlyRecoverable, 0);
  assert.equal(below.highMonthlyRecoverable, 0);
  assert.ok(below.plain.join(" ").indexOf("below the manual fill rate") !== -1);
  assert.ok(below.sentence.indexOf("incremental recoverable waitlist revenue is 0") !== -1);

  const same = DNWC.calc({
    weeklyAppointments: 40,
    noShowPct: 10,
    shortNoticePct: 10,
    avgValue: 100,
    waitlistMinutes: 6,
    manualFillPct: 40,
    hourlyWage: 20,
    autoFillPct: 40,
    weeksPerMonth: 4
  });
  finiteResult(same);
  assert.equal(same.incrementalFillPct, 0);
  assert.ok(same.plain.join(" ").indexOf("equals the manual fill rate") !== -1);
});

test("combined empty-chair rate and high fill-rate range stop at 100%", () => {
  const combined = DNWC.calc({
    weeklyAppointments: 50,
    noShowPct: 60,
    shortNoticePct: 50,
    avgValue: 100,
    waitlistMinutes: 10,
    manualFillPct: 10,
    hourlyWage: 20,
    autoFillPct: 20,
    weeksPerMonth: 4
  });
  finiteResult(combined);
  assert.equal(combined.rawCombinedPct, 110);
  assert.equal(combined.combinedPct, 100);
  assert.equal(combined.combinedCapped, true);
  close(combined.weeklyOpenings, 50, "cannot exceed weekly appointments");
  close(combined.monthlyOpenings, 200, "month");
  assert.equal(combined.highMonthlyLost, combined.monthlyLost);
  assert.ok(combined.plain.join(" ").indexOf("stopped at 100%") !== -1);

  const highRate = DNWC.calc({
    weeklyAppointments: 100,
    noShowPct: 90,
    shortNoticePct: 0,
    avgValue: 100,
    waitlistMinutes: 5,
    manualFillPct: 0,
    hourlyWage: 20,
    autoFillPct: 90,
    weeksPerMonth: 4
  });
  finiteResult(highRate);
  assert.equal(highRate.combinedPct, 90);
  close(highRate.lowMonthlyLost, 100 * 0.675 * 4 * 100, "low combined 67.5");
  assert.equal(highRate.highCombinedClamped, true);
  close(highRate.highMonthlyOpenings, 100 * 4, "high combined stopped at 100");
  close(highRate.highMonthlyLost, 100 * 4 * 100, "high lost");
  assert.equal(highRate.incrementalFillPct, 90);
  close(highRate.lowIncrementalFillPct, 67.5, "low gap");
  assert.equal(highRate.highIncrementalFillPct, 100);
  assert.equal(highRate.highGapClamped, true);
  close(highRate.highIncrementalFilled, highRate.monthlyOpenings, "cannot exceed openings");
  assert.ok(highRate.plain.join(" ").indexOf("stopped at 100%") !== -1);
});

test("all zeros is a real zero, not a divide-by-zero", () => {
  const r = DNWC.calc({
    weeklyAppointments: 0,
    noShowPct: 0,
    shortNoticePct: 0,
    avgValue: 0,
    useMix: false,
    hygieneSharePct: 0,
    hygieneValue: 0,
    restorativeValue: 0,
    waitlistMinutes: 0,
    manualFillPct: 0,
    hourlyWage: 0,
    autoFillPct: 0,
    weeksPerMonth: 0
  });
  finiteResult(r);
  assert.equal(r.monthlyLost, 0);
  assert.equal(r.monthlyHours, 0);
  assert.equal(r.monthlyRecoverable, 0);
  assert.equal(r.lowMonthlyRecoverable, 0);
  assert.equal(r.highMonthlyRecoverable, 0);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("blank inputs are zeros; negatives and bad percents error", () => {
  const blank = DNWC.calc({
    weeklyAppointments: "",
    noShowPct: " ",
    shortNoticePct: null,
    avgValue: undefined,
    waitlistMinutes: "  ",
    manualFillPct: "",
    hourlyWage: "",
    autoFillPct: "",
    weeksPerMonth: "  "
  });
  finiteResult(blank);
  assert.equal(blank.monthlyLost, 0);
  assert.equal(blank.monthlyRecoverable, 0);

  const empty = DNWC.calc();
  finiteResult(empty);
  assert.equal(empty.weeksPerMonth, 4.33);
  assert.equal(empty.monthlyLost, 0);

  assert.ok(DNWC.calc({ weeklyAppointments: -1, noShowPct: 0, shortNoticePct: 0, avgValue: 0, waitlistMinutes: 0, manualFillPct: 0, hourlyWage: 0, autoFillPct: 0 }).error.indexOf("cannot be negative") !== -1);
  assert.ok(DNWC.calc({ weeklyAppointments: "nope", noShowPct: 0, shortNoticePct: 0, avgValue: 0, waitlistMinutes: 0, manualFillPct: 0, hourlyWage: 0, autoFillPct: 0 }).error.indexOf("Weekly appointments") !== -1);
  assert.ok(DNWC.calc({ weeklyAppointments: 1, noShowPct: 101, shortNoticePct: 0, avgValue: 0, waitlistMinutes: 0, manualFillPct: 0, hourlyWage: 0, autoFillPct: 0 }).error.indexOf("0 to 100") !== -1);
  assert.ok(DNWC.calc({ weeklyAppointments: 1, noShowPct: 10, shortNoticePct: 10, avgValue: 1, waitlistMinutes: 1, manualFillPct: 10, hourlyWage: 1, autoFillPct: 101 }).error.indexOf("Automated") !== -1);

  const tooBig = DNWC.calc({
    weeklyAppointments: 1e308,
    noShowPct: 100,
    shortNoticePct: 0,
    avgValue: 1e308,
    waitlistMinutes: 1e308,
    manualFillPct: 0,
    hourlyWage: 1e308,
    autoFillPct: 100,
    weeksPerMonth: 1e308
  });
  assert.ok(tooBig.error);
  assert.equal(JSON.stringify(tooBig).indexOf("NaN"), -1);
});

test("formatting helpers", () => {
  assert.equal(DNWC.money(0), "$0.00");
  assert.equal(DNWC.money(5196), "$5,196.00");
  assert.equal(DNWC.cents(1.239), 1.24);
  assert.equal(DNWC.fmt2(12.3), "12.30");
  assert.equal(DNWC.fmtTrim(12.3), "12.3");
  assert.equal(DNWC.fmtTrim(12), "12");
  assert.equal(DNWC.incrementalFill(30, 55), 25);
  assert.equal(DNWC.incrementalFill(55, 30), 0);
  assert.equal(DNWC.clampPct(-4), 0);
  assert.equal(DNWC.clampPct(140), 100);
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf("Dental No-Show") !== -1);
  assert.ok(html.indexOf("editable estimate") !== -1);
  assert.ok(html.indexOf("Copy summary") !== -1);
  assert.ok(html.indexOf("Copy PTO runbook") !== -1);
  assert.ok(html.indexOf("Copy same-day SMS") !== -1);
  assert.ok(html.indexOf("Copy next-day SMS") !== -1);
  assert.ok(html.indexOf("Copy short-window SMS") !== -1);
  assert.ok(html.indexOf("Front-Desk PTO / Out-of-Office Phone &amp; Cancellation Runbook") !== -1);
  assert.ok(html.indexOf("HIPAA / TCPA privacy note") !== -1);
  assert.ok(html.indexOf("minimum necessary") !== -1);
  assert.ok(html.indexOf("Not legal, financial, or HIPAA advice") !== -1);
  assert.ok(html.indexOf("user-entered estimates") !== -1);
  assert.ok(html.indexOf("not a survey") !== -1);
  assert.ok(html.indexOf('href="../dental-recall-revenue-calc/"') !== -1);
  assert.ok(html.indexOf('href="../dental-missed-call-cost/"') !== -1);
  assert.ok(html.indexOf('href="../dental-holiday-call-planner/"') !== -1);
  assert.ok(html.indexOf('href="../dental-front-desk-cost/"') !== -1);
  assert.ok(html.indexOf('href="../first-ring/"') !== -1);
  assert.ok(html.indexOf("../first-ring/#audit") !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/og.png") !== -1);
  assert.ok(html.indexOf('name="twitter:card"') !== -1);
  assert.ok(html.indexOf('property="og:image"') !== -1);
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
  assert.equal(app.url, "https://akiba-labs.github.io/dental-noshow-waitlist-calc/");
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
  assert.equal(Number(valueOf("weeklyAppointments")), DNWC.DEFAULTS.weeklyAppointments);
  assert.equal(Number(valueOf("noShowPct")), DNWC.DEFAULTS.noShowPct);
  assert.equal(Number(valueOf("shortNoticePct")), DNWC.DEFAULTS.shortNoticePct);
  assert.equal(Number(valueOf("avgValue")), DNWC.DEFAULTS.avgValue);
  assert.equal(Number(valueOf("hygieneSharePct")), DNWC.DEFAULTS.hygieneSharePct);
  assert.equal(Number(valueOf("hygieneValue")), DNWC.DEFAULTS.hygieneValue);
  assert.equal(Number(valueOf("restorativeValue")), DNWC.DEFAULTS.restorativeValue);
  assert.equal(Number(valueOf("waitlistMinutes")), DNWC.DEFAULTS.waitlistMinutes);
  assert.equal(Number(valueOf("manualFillPct")), DNWC.DEFAULTS.manualFillPct);
  assert.equal(Number(valueOf("hourlyWage")), DNWC.DEFAULTS.hourlyWage);
  assert.equal(Number(valueOf("autoFillPct")), DNWC.DEFAULTS.autoFillPct);
  assert.equal(Number(valueOf("weeksPerMonth")), DNWC.DEFAULTS.weeksPerMonth);

  DNWC.SCRIPTS.forEach(function (s) {
    assert.ok(html.indexOf(s.text.split("\n")[0]) !== -1, s.id);
  });
  assert.ok(html.indexOf("Covering person") !== -1);

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 57);
  assert.ok(index.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/") !== -1);
  assert.ok(index.indexOf('"position":56') !== -1);
  assert.ok(index.indexOf("Search 57 tools") !== -1);
  assert.ok(index.indexOf("57 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/") !== -1);
  assert.ok(dentalSection.indexOf("Dental No-Show") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-noshow-waitlist-calc/") !== -1);
  assert.ok(dentalLlms.indexOf("Incremental fill rate") !== -1);

  const firstRing = fs.readFileSync(path.join(root, "first-ring", "index.html"), "utf8");
  assert.ok(firstRing.indexOf('href="../dental-noshow-waitlist-calc/"') !== -1);
  assert.ok(firstRing.indexOf('href="../dental-recall-revenue-calc/"') !== -1);
  assert.ok(firstRing.indexOf('href="../dental-holiday-call-planner/"') !== -1);
  const recall = fs.readFileSync(path.join(root, "dental-recall-revenue-calc", "index.html"), "utf8");
  assert.ok(recall.indexOf('href="../dental-noshow-waitlist-calc/"') !== -1);
});
