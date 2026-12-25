/* Math checks for the dental holiday closure call planner.
   Run: node --test dental-holiday-call-planner/test_calc.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DHCP = require("./calc.js");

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
    "closedDayCalls", "afterHoursCalls", "missedCalls", "missedNewPatientCalls",
    "missedNewPatients", "missedValue", "lowMissedNewPatients", "highMissedNewPatients",
    "lowMissedValue", "highMissedValue", "lowBookingPct", "highBookingPct"
  ].forEach(function (k) {
    assert.equal(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
}

const SAMPLE = {
  closedWeekdays: 4,
  typicalDailyCalls: 20,
  afterHoursSharePct: 20,
  newPatientSharePct: 30,
  bookingRatePct: 50,
  patientValue: 500,
  phonesCovered: "no"
};

test("exported constants, checklist, and cited context", () => {
  assert.equal(DHCP.RANGE, 0.25);
  assert.equal(DHCP.SOURCE_URL, "https://www.dentistrytoday.com/dental-holiday-report-reveals-when-practices-miss-calls/");
  assert.ok(DHCP.CHECKLIST.indexOf("26 Dec") !== -1);
  assert.ok(DHCP.CHECKLIST.indexOf("28-30 Dec") !== -1);
  assert.ok(DHCP.CHECKLIST.indexOf("First Monday back") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("27%") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("5% above a normal Friday") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("85%") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("7 missed calls a day") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("3 from new patients") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("22.9%") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("25%") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("18%") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf("not defaults for this practice") !== -1);
  assert.ok(DHCP.CONTEXT_NOTE.indexOf(DHCP.SOURCE_URL) !== -1);
});

test("uncovered phones: missed calls equal closed-day calls", () => {
  const r = DHCP.calc(SAMPLE);
  finiteResult(r);
  close(r.closedDayCalls, 80, "closed-day calls");
  close(r.afterHoursCalls, 16, "after-hours calls");
  close(r.missedCalls, 80, "missed calls");
  close(r.missedNewPatientCalls, 24, "new-patient calls");
  close(r.missedNewPatients, 12, "missed new patients");
  close(r.missedValue, 6000, "value");
  close(r.lowBookingPct, 37.5, "low booking");
  close(r.highBookingPct, 62.5, "high booking");
  close(r.lowMissedNewPatients, 9, "low patients");
  close(r.highMissedNewPatients, 15, "high patients");
  close(r.lowMissedValue, 4500, "low value");
  close(r.highMissedValue, 7500, "high value");
  assert.ok(r.lowMissedValue <= r.missedValue);
  assert.ok(r.missedValue <= r.highMissedValue);
  assert.equal(r.phonesCovered, false);
  assert.ok(r.plain.join(" ").indexOf("not covered") !== -1);
  assert.ok(r.plain.join(" ").indexOf("High booking rate = 62.5%") !== -1);
  assert.ok(r.summary.indexOf("26 Dec") !== -1);
  assert.ok(r.summary.indexOf("not defaults for this practice") !== -1);
});

test("covered phones: missed calls equal after-hours closed-day calls", () => {
  const r = DHCP.calc(Object.assign({}, SAMPLE, { phonesCovered: "yes" }));
  finiteResult(r);
  close(r.closedDayCalls, 80, "closed-day calls");
  close(r.afterHoursCalls, 16, "after-hours");
  close(r.missedCalls, 16, "missed");
  close(r.missedNewPatients, 16 * 0.3 * 0.5, "patients");
  close(r.missedValue, r.missedNewPatients * 500, "value");
  assert.equal(r.phonesCovered, true);
  assert.ok(r.plain.join(" ").indexOf("Phones are covered") !== -1);
});

test("booking-rate high end stops at 100%", () => {
  const r = DHCP.calc({
    closedWeekdays: 2,
    typicalDailyCalls: 10,
    afterHoursSharePct: 0,
    newPatientSharePct: 100,
    bookingRatePct: 90,
    patientValue: 10,
    phonesCovered: false
  });
  finiteResult(r);
  assert.equal(r.lowBookingPct, 67.5);
  assert.equal(r.highBookingPct, 100);
  assert.equal(r.highClamped, true);
  close(r.missedCalls, 20, "missed");
  close(r.missedNewPatients, 18, "mid");
  close(r.lowMissedNewPatients, 13.5, "low");
  close(r.highMissedNewPatients, 20, "high");
  assert.ok(r.plain.join(" ").indexOf("stopped at 100%") !== -1);
});

test("zeros are real zeros, not divide-by-zero", () => {
  const r = DHCP.calc({
    closedWeekdays: 0,
    typicalDailyCalls: 0,
    afterHoursSharePct: 0,
    newPatientSharePct: 0,
    bookingRatePct: 0,
    patientValue: 0,
    phonesCovered: "no"
  });
  finiteResult(r);
  assert.equal(r.missedCalls, 0);
  assert.equal(r.missedValue, 0);
  assert.equal(r.lowMissedValue, 0);
  assert.equal(r.highMissedValue, 0);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("empty form is incomplete; negatives and bad percents error", () => {
  const empty = DHCP.calc({});
  assert.equal(empty.error, "");
  assert.equal(empty.incomplete, true);

  const partial = DHCP.calc({ closedWeekdays: 4 });
  assert.equal(partial.incomplete, true);

  assert.ok(DHCP.calc(Object.assign({}, SAMPLE, { closedWeekdays: -1 })).error.indexOf("cannot be negative") !== -1);
  assert.ok(DHCP.calc(Object.assign({}, SAMPLE, { typicalDailyCalls: "nope" })).error.indexOf("Typical daily calls") !== -1);
  assert.ok(DHCP.calc(Object.assign({}, SAMPLE, { afterHoursSharePct: 101 })).error.indexOf("0 to 100") !== -1);
  assert.ok(DHCP.calc(Object.assign({}, SAMPLE, { bookingRatePct: -2 })).error.indexOf("0 to 100") !== -1);
  assert.ok(DHCP.calc(Object.assign({}, SAMPLE, { phonesCovered: "maybe" })).error.indexOf("phones are covered") !== -1);

  const tooBig = DHCP.calc({
    closedWeekdays: 1e308,
    typicalDailyCalls: 1e308,
    afterHoursSharePct: 100,
    newPatientSharePct: 100,
    bookingRatePct: 100,
    patientValue: 1e308,
    phonesCovered: "no"
  });
  assert.ok(tooBig.error);
  assert.equal(JSON.stringify(tooBig).indexOf("NaN"), -1);
});

test("formatting helpers", () => {
  assert.equal(DHCP.money(0), "$0.00");
  assert.equal(DHCP.money(6000), "$6,000.00");
  assert.equal(DHCP.cents(1.239), 1.24);
  assert.equal(DHCP.fmt2(12.3), "12.30");
  assert.equal(DHCP.fmtTrim(12.3), "12.3");
  assert.equal(DHCP.fmtTrim(12), "12");
  assert.equal(DHCP.clampPct(-4), 0);
  assert.equal(DHCP.clampPct(140), 100);
  assert.equal(DHCP.missedFrom(80, false, 20), 80);
  assert.equal(DHCP.missedFrom(80, true, 20), 16);
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf("Dental Holiday Closure") !== -1);
  assert.ok(html.indexOf("Copy coverage checklist") !== -1);
  assert.ok(html.indexOf("26 Dec") !== -1);
  assert.ok(html.indexOf("28-30 Dec") !== -1);
  assert.ok(html.indexOf("first Monday back") !== -1);
  assert.ok(html.indexOf("https://www.dentistrytoday.com/dental-holiday-report-reveals-when-practices-miss-calls/") !== -1);
  assert.ok(html.indexOf("not defaults for this practice") !== -1);
  assert.ok(html.indexOf("22.9%") !== -1);
  assert.ok(html.indexOf("Not legal, financial, or HIPAA advice") !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/dental-missed-call-cost/"') !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/dental-noshow-waitlist-calc/"') !== -1);
  assert.ok(html.indexOf('href="https://akiba-labs.github.io/first-ring/"') !== -1);
  const firstRing = fs.readFileSync(path.join(__dirname, "..", "first-ring", "index.html"), "utf8");
  assert.ok(firstRing.indexOf('href="../dental-holiday-call-planner/"') !== -1);
  const noshow = fs.readFileSync(path.join(__dirname, "..", "dental-noshow-waitlist-calc", "index.html"), "utf8");
  assert.ok(noshow.indexOf('href="../dental-holiday-call-planner/"') !== -1);
  const missed = fs.readFileSync(path.join(__dirname, "..", "dental-missed-call-cost", "index.html"), "utf8");
  assert.ok(missed.indexOf('href="/dental-holiday-call-planner/"') !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/og.png") !== -1);
  assert.ok(html.indexOf('name="twitter:card"') !== -1);
  assert.ok(html.indexOf('property="og:image"') !== -1);
  assert.ok(fs.existsSync(path.join(__dirname, "og.png")));
  assert.equal(html.indexOf("google-analytics"), -1);
  assert.equal(html.indexOf("googletagmanager"), -1);
  assert.equal(html.indexOf("fetch("), -1);
  assert.equal(html.indexOf("XMLHttpRequest"), -1);
  assert.equal(html.indexOf("localStorage"), -1);
  assert.equal(html.indexOf("vercel.app"), -1);

  const srcs = [];
  const srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
  let srcMatch;
  while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
  assert.deepEqual(srcs, ["calc.js"]);

  ["closedWeekdays", "typicalDailyCalls", "afterHoursSharePct", "newPatientSharePct", "bookingRatePct", "patientValue"].forEach(function (id) {
    const m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
    assert.ok(m, "missing input " + id);
    assert.equal(/value="/.test(m[0]), false, id + " should start empty");
    assert.ok(/placeholder="/.test(m[0]), id + " placeholder");
  });
  assert.equal(html.indexOf('value="27"'), -1);
  assert.equal(html.indexOf('value="22.9"'), -1);
  assert.equal(html.indexOf('value="85"'), -1);

  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ld, "JSON-LD");
  const data = JSON.parse(ld[1]);
  assert.ok(Array.isArray(data["@graph"]));
  const app = data["@graph"].find((n) => n["@type"] === "WebApplication");
  const faq = data["@graph"].find((n) => n["@type"] === "FAQPage");
  assert.ok(app);
  assert.equal(app.url, "https://akiba-labs.github.io/dental-holiday-call-planner/");
  assert.equal(app.offers.price, "0");
  assert.ok(faq);
  assert.equal(faq.mainEntity.length, 5);
  assert.equal(faq.mainEntity[4].name, "Is anything stored?");
  assert.ok(faq.mainEntity[3].acceptedAnswer.text.indexOf("not defaults") !== -1);

  DHCP.CHECKLIST.split("\n").forEach(function (line) {
    if (line) assert.ok(html.indexOf(line.replace(/&/g, "&amp;")) !== -1 || html.indexOf(line) !== -1, line);
  });

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 57);
  assert.ok(index.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/") !== -1);
  assert.ok(index.indexOf('"position":57') !== -1);
  assert.ok(index.indexOf("Search 57 tools") !== -1);
  assert.ok(index.indexOf("57 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/") !== -1);
  assert.ok(dentalSection.indexOf("Dental Holiday Closure") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-holiday-call-planner/") !== -1);
  assert.ok(dentalLlms.indexOf("Missed calls across the closure") !== -1);
  const euParcelLine = llms.split("\n").find(function (line) {
    return line.indexOf("https://akiba-labs.github.io/japan-eu-parcel/") !== -1;
  });
  assert.ok(euParcelLine);
  assert.equal(euParcelLine.indexOf("Keyless JSON API + MCP"), -1);
  assert.ok(euParcelLine.indexOf("browser checker is live on GitHub Pages") !== -1);
  assert.ok(euParcelLine.indexOf("JSON API and MCP tool are not available") !== -1);
  assert.ok(euParcelLine.indexOf("Vercel host is down") !== -1);
});
