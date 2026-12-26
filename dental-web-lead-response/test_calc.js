/* Math checks for the overnight web-form lead response calculator.
   Run: node --test dental-web-lead-response/test_calc.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DWLR = require("./calc.js");

function close(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (label || "") + " " + actual + " !== " + expected);
}

function finiteResult(r) {
  assert.equal(r.error, "");
  assert.equal(r.incomplete, false);
  const blob = JSON.stringify(r);
  assert.equal(blob.indexOf("NaN"), -1);
  assert.equal(blob.indexOf("Infinity"), -1);
  assert.equal(r.summary.indexOf("NaN"), -1);
  assert.equal(r.summary.indexOf("Infinity"), -1);
  assert.equal(r.plain.join(" ").indexOf("NaN"), -1);
  [
    "lostWeek", "lostMonth", "lostYear", "valueWeek", "valueMonth", "valueYear",
    "lowLostWeek", "highLostWeek", "lowLostMonth", "highLostMonth", "lowLostYear", "highLostYear",
    "lowValueWeek", "highValueWeek", "lowValueMonth", "highValueMonth", "lowValueYear", "highValueYear",
    "lowBookingPct", "highBookingPct"
  ].forEach(function (k) {
    assert.equal(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
}

const SAMPLE = {
  submissionsPerWeek: 8,
  hoursUntilCallback: 14,
  bookElsewherePct: 40,
  bookingRatePct: 50,
  patientValue: 500
};

test("exported constants and checklist", () => {
  assert.equal(DWLR.RANGE, 0.25);
  assert.equal(DWLR.WEEKS_PER_MONTH, 4.33);
  assert.equal(DWLR.MONTHS_PER_YEAR, 12);
  assert.ok(DWLR.CHECKLIST.indexOf("Next-morning web-form callback checklist") !== -1);
  assert.ok(DWLR.CHECKLIST.indexOf("First thing after open") !== -1);
  assert.ok(DWLR.CHECKLIST.indexOf("already booked elsewhere") !== -1);
  assert.ok(DWLR.PRIVACY_NOTE.indexOf("minimum necessary") !== -1);
});

test("sample week: lost patients and first-year value", () => {
  const r = DWLR.calc(SAMPLE);
  finiteResult(r);
  close(r.lostWeek, 8 * 0.4 * 0.5, "lost week");
  close(r.lostMonth, r.lostWeek * 4.33, "lost month");
  close(r.lostYear, r.lostMonth * 12, "lost year");
  close(r.valueWeek, r.lostWeek * 500, "value week");
  close(r.valueMonth, r.lostMonth * 500, "value month");
  close(r.valueYear, r.lostYear * 500, "value year");
  close(r.lowBookingPct, 37.5, "low booking");
  close(r.highBookingPct, 62.5, "high booking");
  close(r.lowLostWeek, 8 * 0.4 * 0.375, "low week");
  close(r.highLostWeek, 8 * 0.4 * 0.625, "high week");
  close(r.lowValueMonth, r.lowLostMonth * 500, "low month value");
  close(r.highValueMonth, r.highLostMonth * 500, "high month value");
  assert.ok(r.lowValueMonth <= r.valueMonth);
  assert.ok(r.valueMonth <= r.highValueMonth);
  assert.ok(r.plain.join(" ").indexOf("Lost new patients per week") !== -1);
  assert.ok(r.plain.join(" ").indexOf("4.33 is 52") !== -1);
  assert.ok(r.summary.indexOf("Overnight Web-Form Lead Response Calculator") !== -1);
  assert.ok(r.summary.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
});

test("zero callback hours means no overnight delay loss", () => {
  const r = DWLR.calc(Object.assign({}, SAMPLE, { hoursUntilCallback: 0 }));
  finiteResult(r);
  assert.equal(r.lostWeek, 0);
  assert.equal(r.lostMonth, 0);
  assert.equal(r.lostYear, 0);
  assert.equal(r.valueMonth, 0);
  assert.equal(r.lowValueMonth, 0);
  assert.equal(r.highValueMonth, 0);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
  assert.ok(r.plain.join(" ").indexOf("no overnight delay") !== -1);
});

test("booking-rate high end stops at 100%", () => {
  const r = DWLR.calc({
    submissionsPerWeek: 10,
    hoursUntilCallback: 12,
    bookElsewherePct: 100,
    bookingRatePct: 90,
    patientValue: 10
  });
  finiteResult(r);
  assert.equal(r.lowBookingPct, 67.5);
  assert.equal(r.highBookingPct, 100);
  assert.equal(r.highClamped, true);
  close(r.lostWeek, 9, "mid");
  close(r.lowLostWeek, 6.75, "low");
  close(r.highLostWeek, 10, "high");
  assert.ok(r.plain.join(" ").indexOf("stopped at 100%") !== -1);
});

test("zeros are real zeros, not divide-by-zero", () => {
  const r = DWLR.calc({
    submissionsPerWeek: 0,
    hoursUntilCallback: 0,
    bookElsewherePct: 0,
    bookingRatePct: 0,
    patientValue: 0
  });
  finiteResult(r);
  assert.equal(r.lostWeek, 0);
  assert.equal(r.valueMonth, 0);
  assert.equal(r.lowValueMonth, 0);
  assert.equal(r.highValueMonth, 0);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("empty form is incomplete; negatives and bad percents error", () => {
  const empty = DWLR.calc({});
  assert.equal(empty.error, "");
  assert.equal(empty.incomplete, true);

  const partial = DWLR.calc({ submissionsPerWeek: 8 });
  assert.equal(partial.incomplete, true);

  const blankStrings = DWLR.calc({
    submissionsPerWeek: "",
    hoursUntilCallback: "  ",
    bookElsewherePct: "",
    bookingRatePct: "",
    patientValue: ""
  });
  assert.equal(blankStrings.incomplete, true);

  assert.ok(DWLR.calc(Object.assign({}, SAMPLE, { submissionsPerWeek: -1 })).error.indexOf("cannot be negative") !== -1);
  assert.ok(DWLR.calc(Object.assign({}, SAMPLE, { hoursUntilCallback: -2 })).error.indexOf("cannot be negative") !== -1);
  assert.ok(DWLR.calc(Object.assign({}, SAMPLE, { patientValue: "nope" })).error.indexOf("First-year new-patient value") !== -1);
  assert.ok(DWLR.calc(Object.assign({}, SAMPLE, { bookElsewherePct: 101 })).error.indexOf("0 to 100") !== -1);
  assert.ok(DWLR.calc(Object.assign({}, SAMPLE, { bookingRatePct: -2 })).error.indexOf("0 to 100") !== -1);

  const tooBig = DWLR.calc({
    submissionsPerWeek: 1e308,
    hoursUntilCallback: 14,
    bookElsewherePct: 100,
    bookingRatePct: 100,
    patientValue: 1e308
  });
  assert.ok(tooBig.error);
  assert.equal(JSON.stringify(tooBig).indexOf("NaN"), -1);
});

test("formatting helpers", () => {
  assert.equal(DWLR.money(0), "$0.00");
  assert.equal(DWLR.money(800), "$800.00");
  assert.equal(DWLR.cents(1.239), 1.24);
  assert.equal(DWLR.fmt2(1.6), "1.60");
  assert.equal(DWLR.fmtTrim(12.3), "12.3");
  assert.equal(DWLR.fmtTrim(12), "12");
  assert.equal(DWLR.clampPct(-4), 0);
  assert.equal(DWLR.clampPct(140), 100);
  const delayed = DWLR.lostFrom(8, 14, 40, 50, 500);
  close(delayed.lostWeek, 1.6, "lostFrom delayed");
  const immediate = DWLR.lostFrom(8, 0, 40, 50, 500);
  assert.equal(immediate.lostWeek, 0);
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf("Overnight Web-Form Lead Response Calculator") !== -1);
  assert.ok(html.indexOf("Copy callback checklist") !== -1);
  assert.ok(html.indexOf("Lost new patients per week") !== -1);
  assert.ok(html.indexOf("4.33 is 52") !== -1);
  assert.ok(html.indexOf("Not legal, financial, or HIPAA advice") !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/dental-missed-call-cost/"') !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/first-ring/"') !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-web-lead-response/og.png") !== -1);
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

  const srcs = [];
  const srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
  let srcMatch;
  while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
  assert.deepEqual(srcs, ["calc.js"]);

  ["submissionsPerWeek", "hoursUntilCallback", "bookElsewherePct", "bookingRatePct", "patientValue"].forEach(function (id) {
    const m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
    assert.ok(m, "missing input " + id);
    assert.equal(/value="/.test(m[0]), false, id + " should start empty");
    assert.ok(/placeholder="/.test(m[0]), id + " placeholder");
  });

  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ld, "JSON-LD");
  const data = JSON.parse(ld[1]);
  assert.ok(Array.isArray(data["@graph"]));
  const app = data["@graph"].find((n) => n["@type"] === "WebApplication");
  const faq = data["@graph"].find((n) => n["@type"] === "FAQPage");
  assert.ok(app);
  assert.equal(app.url, "https://akiba-labs.github.io/dental-web-lead-response/");
  assert.equal(app.offers.price, "0");
  assert.ok(faq);
  assert.equal(faq.mainEntity.length, 5);
  assert.equal(faq.mainEntity[4].name, "Is anything stored?");

  DWLR.CHECKLIST.split("\n").forEach(function (line) {
    if (line) assert.ok(html.indexOf(line.replace(/&/g, "&amp;")) !== -1 || html.indexOf(line) !== -1, line);
  });

  const firstRing = fs.readFileSync(path.join(__dirname, "..", "first-ring", "index.html"), "utf8");
  assert.ok(firstRing.indexOf("dental-web-lead-response") !== -1);
  const missed = fs.readFileSync(path.join(__dirname, "..", "dental-missed-call-cost", "index.html"), "utf8");
  assert.ok(missed.indexOf("dental-web-lead-response") !== -1);
  const holiday = fs.readFileSync(path.join(__dirname, "..", "dental-holiday-call-planner", "index.html"), "utf8");
  assert.ok(holiday.indexOf("dental-web-lead-response") !== -1);

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 58);
  assert.ok(index.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
  assert.ok(index.indexOf('"position":58') !== -1);
  assert.ok(index.indexOf("Search 58 tools") !== -1);
  assert.ok(index.indexOf("58 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
  assert.ok(dentalSection.indexOf("Overnight Web-Form Lead Response Calculator") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-web-lead-response/") !== -1);
  assert.ok(dentalLlms.indexOf("Lost new patients per week") !== -1);
});
