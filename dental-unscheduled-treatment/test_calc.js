/* Math checks for the unscheduled treatment follow-up calculator.
   Run: node --test dental-unscheduled-treatment/test_calc.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DUTF = require("./calc.js");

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
    "unscheduledProduction", "yearEndPlans", "yearEndProduction",
    "notYetContacted", "expectedBookings", "recoverableValue"
  ].forEach(function (k) {
    assert.equal(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
}

const SAMPLE = {
  unscheduledPlans: 20,
  expirePct: 60,
  treatmentValue: 1200,
  contactRatePct: 40,
  bookAfterFollowUpPct: 30
};

test("exported checklist and privacy note", () => {
  assert.ok(DUTF.CHECKLIST.indexOf("First-day-back unscheduled treatment callback checklist") !== -1);
  assert.ok(DUTF.CHECKLIST.indexOf("First thing on the first day back") !== -1);
  assert.ok(DUTF.CHECKLIST.indexOf("31 Dec") !== -1);
  assert.ok(DUTF.CHECKLIST.indexOf("already scheduled") !== -1);
  assert.ok(DUTF.PRIVACY_NOTE.indexOf("minimum necessary") !== -1);
});

test("sample: unscheduled production and recoverable year-end value", () => {
  const r = DUTF.calc(SAMPLE);
  finiteResult(r);
  close(r.unscheduledProduction, 20 * 1200, "production");
  close(r.yearEndPlans, 20 * 0.6, "year-end plans");
  close(r.yearEndProduction, 12 * 1200, "year-end production");
  close(r.notYetContacted, 12 * (1 - 0.4), "not yet contacted");
  close(r.expectedBookings, 7.2 * 0.3, "expected bookings");
  close(r.recoverableValue, 2.16 * 1200, "recoverable");
  assert.ok(r.plain.join(" ").indexOf("Estimated unscheduled production") !== -1);
  assert.ok(r.plain.join(" ").indexOf("Estimated recoverable value before year-end") !== -1);
  assert.ok(r.summary.indexOf("Dental Unscheduled Treatment Follow-Up Calculator") !== -1);
  assert.ok(r.summary.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
});

test("zero expire share leaves production but no year-end recoverable value", () => {
  const r = DUTF.calc(Object.assign({}, SAMPLE, { expirePct: 0 }));
  finiteResult(r);
  close(r.unscheduledProduction, 24000, "production");
  assert.equal(r.yearEndPlans, 0);
  assert.equal(r.yearEndProduction, 0);
  assert.equal(r.notYetContacted, 0);
  assert.equal(r.expectedBookings, 0);
  assert.equal(r.recoverableValue, 0);
  assert.ok(r.sentence.indexOf("recoverable value before year-end is 0") !== -1);
});

test("boundary percents: 0 and 100", () => {
  const noneExpire = DUTF.calc(Object.assign({}, SAMPLE, { expirePct: 0 }));
  finiteResult(noneExpire);
  assert.equal(noneExpire.recoverableValue, 0);

  const allExpire = DUTF.calc(Object.assign({}, SAMPLE, { expirePct: 100 }));
  finiteResult(allExpire);
  close(allExpire.yearEndPlans, 20, "all expire");
  close(allExpire.notYetContacted, 20 * 0.6, "not contacted at 40%");
  close(allExpire.recoverableValue, 20 * 0.6 * 0.3 * 1200, "recoverable all expire");

  const noContact = DUTF.calc(Object.assign({}, SAMPLE, { contactRatePct: 0 }));
  finiteResult(noContact);
  close(noContact.notYetContacted, 12, "none contacted");
  close(noContact.recoverableValue, 12 * 0.3 * 1200, "recoverable none contacted");

  const allContact = DUTF.calc(Object.assign({}, SAMPLE, { contactRatePct: 100 }));
  finiteResult(allContact);
  assert.equal(allContact.notYetContacted, 0);
  assert.equal(allContact.recoverableValue, 0);
  assert.ok(allContact.sentence.indexOf("100%") !== -1);

  const noBook = DUTF.calc(Object.assign({}, SAMPLE, { bookAfterFollowUpPct: 0 }));
  finiteResult(noBook);
  assert.equal(noBook.expectedBookings, 0);
  assert.equal(noBook.recoverableValue, 0);

  const allBook = DUTF.calc(Object.assign({}, SAMPLE, { bookAfterFollowUpPct: 100 }));
  finiteResult(allBook);
  close(allBook.expectedBookings, 7.2, "all remaining book");
  close(allBook.recoverableValue, 7.2 * 1200, "recoverable all book");
});

test("zeros are real zeros, not divide-by-zero", () => {
  const r = DUTF.calc({
    unscheduledPlans: 0,
    expirePct: 0,
    treatmentValue: 0,
    contactRatePct: 0,
    bookAfterFollowUpPct: 0
  });
  finiteResult(r);
  assert.equal(r.unscheduledProduction, 0);
  assert.equal(r.recoverableValue, 0);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("empty form is incomplete; negatives and bad percents error", () => {
  const empty = DUTF.calc({});
  assert.equal(empty.error, "");
  assert.equal(empty.incomplete, true);

  const partial = DUTF.calc({ unscheduledPlans: 20 });
  assert.equal(partial.incomplete, true);

  const blankStrings = DUTF.calc({
    unscheduledPlans: "",
    expirePct: "  ",
    treatmentValue: "",
    contactRatePct: "",
    bookAfterFollowUpPct: ""
  });
  assert.equal(blankStrings.incomplete, true);

  assert.ok(DUTF.calc(Object.assign({}, SAMPLE, { unscheduledPlans: -1 })).error.indexOf("cannot be negative") !== -1);
  assert.ok(DUTF.calc(Object.assign({}, SAMPLE, { treatmentValue: -2 })).error.indexOf("cannot be negative") !== -1);
  assert.ok(DUTF.calc(Object.assign({}, SAMPLE, { treatmentValue: "nope" })).error.indexOf("Average accepted-treatment value") !== -1);
  assert.ok(DUTF.calc(Object.assign({}, SAMPLE, { expirePct: 101 })).error.indexOf("0 to 100") !== -1);
  assert.ok(DUTF.calc(Object.assign({}, SAMPLE, { contactRatePct: -2 })).error.indexOf("0 to 100") !== -1);
  assert.ok(DUTF.calc(Object.assign({}, SAMPLE, { bookAfterFollowUpPct: 100.1 })).error.indexOf("0 to 100") !== -1);

  const tooBig = DUTF.calc({
    unscheduledPlans: 1e308,
    expirePct: 100,
    treatmentValue: 1e308,
    contactRatePct: 0,
    bookAfterFollowUpPct: 100
  });
  assert.ok(tooBig.error);
  assert.equal(JSON.stringify(tooBig).indexOf("NaN"), -1);
});

test("formatting helpers", () => {
  assert.equal(DUTF.money(0), "$0.00");
  assert.equal(DUTF.money(1200), "$1,200.00");
  assert.equal(DUTF.cents(1.239), 1.24);
  assert.equal(DUTF.fmt2(1.6), "1.60");
  assert.equal(DUTF.fmtTrim(12.3), "12.3");
  assert.equal(DUTF.fmtTrim(12), "12");
  const mid = DUTF.figuresFrom(20, 60, 1200, 40, 30);
  close(mid.unscheduledProduction, 24000, "figuresFrom production");
  close(mid.recoverableValue, 2592, "figuresFrom recoverable");
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf("Dental Unscheduled Treatment Follow-Up Calculator") !== -1);
  assert.ok(html.indexOf("Copy callback checklist") !== -1);
  assert.ok(html.indexOf("Estimated unscheduled production") !== -1);
  assert.ok(html.indexOf("Estimated recoverable value before year-end") !== -1);
  assert.ok(html.indexOf("Not legal, financial, or HIPAA advice") !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/dental-recall-revenue-calc/"') !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/dental-holiday-call-planner/"') !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/first-ring/"') !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/og.png") !== -1);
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

  ["unscheduledPlans", "expirePct", "treatmentValue", "contactRatePct", "bookAfterFollowUpPct"].forEach(function (id) {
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
  assert.equal(app.url, "https://akiba-labs.github.io/dental-unscheduled-treatment/");
  assert.equal(app.offers.price, "0");
  assert.ok(faq);
  assert.equal(faq.mainEntity.length, 5);
  assert.equal(faq.mainEntity[4].name, "Is anything stored?");

  DUTF.CHECKLIST.split("\n").forEach(function (line) {
    if (line) assert.ok(html.indexOf(line.replace(/&/g, "&amp;")) !== -1 || html.indexOf(line) !== -1, line);
  });

  const recall = fs.readFileSync(path.join(__dirname, "..", "dental-recall-revenue-calc", "index.html"), "utf8");
  assert.ok(recall.indexOf("dental-unscheduled-treatment") !== -1);
  const holiday = fs.readFileSync(path.join(__dirname, "..", "dental-holiday-call-planner", "index.html"), "utf8");
  assert.ok(holiday.indexOf("dental-unscheduled-treatment") !== -1);

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 59);
  assert.ok(index.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
  assert.ok(index.indexOf('"position":59') !== -1);
  assert.ok(index.indexOf("Search 59 tools") !== -1);
  assert.ok(index.indexOf("59 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
  assert.ok(dentalSection.indexOf("Dental Unscheduled Treatment Follow-Up Calculator") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-unscheduled-treatment/") !== -1);
  assert.ok(dentalLlms.indexOf("Estimated unscheduled production") !== -1);
});
