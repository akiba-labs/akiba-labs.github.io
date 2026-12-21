/* Call-log failure audit checks.
   Run: node --test ai-call-failure-audit/test_audit.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ACFA = require("./audit.js");

function close(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (label || "") + " " + actual + " !== " + expected);
}

function finiteResult(r) {
  const blob = JSON.stringify(r);
  assert.equal(blob.indexOf("NaN"), -1);
  assert.equal(blob.indexOf("Infinity"), -1);
  assert.equal(r.summary.indexOf("NaN"), -1);
  assert.equal(r.summary.indexOf("Infinity"), -1);
}

test("sample defaults and exported constants", () => {
  assert.equal(ACFA.WEEKS_PER_MONTH, 4.33);
  assert.equal(ACFA.SAMPLE.period, "week");
  assert.equal(ACFA.SAMPLE.totalCalls, 80);
  assert.equal(ACFA.SAMPLE.unbookedMessages, 18);
  assert.equal(ACFA.FIXES.length, 5);
  assert.equal(ACFA.COMPARE.length, 5);
  assert.equal(ACFA.MODES.length, 4);
  assert.deepEqual(ACFA.MODES.map((m) => m.label), [
    "Greeting Hang-Up",
    "Mid-Call Drop-Off / Latency",
    "Missing Live Transfer",
    "Message-Only Loop / No PMS Write-Back"
  ]);
});

test("weekly sample scales counts by 4.33 and keeps the AI fee monthly", () => {
  const r = ACFA.calc(ACFA.SAMPLE);
  assert.equal(r.period, "week");
  assert.equal(r.multiplier, 4.33);
  assert.equal(r.completed, 30);
  close(r.completionRate, 30 / 80, "completion");
  close(r.incompleteRate, 50 / 80, "incomplete");
  close(r.monthlyTotalCalls, 80 * 4.33, "monthly calls");
  close(r.monthlyNewPatients, 8 * 4.33, "monthly new");
  close(r.monthlyMessages, 18 * 4.33, "monthly messages");
  close(r.callbackHours, 18 * 4.33 * (8 / 60), "hours");
  close(r.laborCost, r.callbackHours * 22, "labor");
  close(r.monthlyCost, 300 + r.laborCost, "monthly cost");
  close(r.costPerNewPatient, r.monthlyCost / (8 * 4.33), "cost per new");
  assert.equal(r.monthlyFee, 300);
  assert.equal(r.diagnosis.id, "message");
  assert.equal(r.diagnosis.label, "Message-Only Loop / No PMS Write-Back");
  assert.ok(r.summary.indexOf("×4.33") !== -1);
  assert.ok(r.summary.indexOf("not a vendor benchmark") !== -1);
  finiteResult(r);
});

test("monthly sample uses multiplier 1 and does not apply 4.33", () => {
  const week = ACFA.calc(ACFA.SAMPLE);
  const month = ACFA.calc(Object.assign({}, ACFA.SAMPLE, { period: "month" }));
  assert.equal(month.period, "month");
  assert.equal(month.multiplier, 1);
  assert.equal(month.completionRate, week.completionRate);
  assert.equal(month.monthlyNewPatients, 8);
  assert.equal(month.monthlyMessages, 18);
  close(month.callbackHours, 18 * (8 / 60), "month hours");
  close(month.laborCost, 2.4 * 22, "month labor");
  close(month.costPerNewPatient, (300 + 52.8) / 8, "month cost");
  assert.equal(ACFA.money(month.costPerNewPatient), "$44.10");
  assert.ok(month.monthlyCost < week.monthlyCost);
  assert.ok(month.summary.indexOf("scaled ×1") !== -1);
  finiteResult(month);
});

test("zero new patients does not divide by zero", () => {
  const r = ACFA.calc({
    period: "month",
    totalCalls: 40,
    greetingHangups: 4,
    midCallDropoffs: 2,
    askedForHuman: 1,
    unbookedMessages: 6,
    newPatients: 0,
    existingPatients: 10,
    monthlyFee: 250,
    callbackMinutes: 10,
    hourlyRate: 20
  });
  close(r.completionRate, 10 / 40, "completion with existing only");
  assert.equal(r.monthlyNewPatients, 0);
  assert.equal(r.costPerNewPatient, null);
  assert.ok(r.laborCost > 0);
  assert.ok(r.summary.indexOf("not a number (no new patients booked)") !== -1);
  assert.ok(r.plain.join(" ").indexOf("divided by zero") !== -1);
  finiteResult(r);
});

test("zero bookings and zero calls stay finite", () => {
  const none = ACFA.calc({
    period: "week",
    totalCalls: 25,
    greetingHangups: 3,
    midCallDropoffs: 1,
    askedForHuman: 0,
    unbookedMessages: 2,
    newPatients: 0,
    existingPatients: 0,
    monthlyFee: 100,
    callbackMinutes: 5,
    hourlyRate: 18
  });
  assert.equal(none.completed, 0);
  assert.equal(none.completionRate, 0);
  assert.equal(none.incompleteRate, 1);
  assert.equal(none.costPerNewPatient, null);
  finiteResult(none);

  const empty = ACFA.calc({
    period: "month",
    totalCalls: 0,
    greetingHangups: 0,
    midCallDropoffs: 0,
    askedForHuman: 0,
    unbookedMessages: 0,
    newPatients: 0,
    existingPatients: 0,
    monthlyFee: 0,
    callbackMinutes: 0,
    hourlyRate: 0
  });
  assert.equal(empty.completionRate, null);
  assert.equal(empty.incompleteRate, null);
  assert.equal(empty.costPerNewPatient, null);
  assert.equal(empty.callbackHours, 0);
  assert.equal(empty.laborCost, 0);
  assert.equal(ACFA.fmtPct(empty.completionRate), "—");
  assert.equal(empty.diagnosis.id, "none");
  finiteResult(empty);
});

test("failure-mode diagnosis branches and tie break", () => {
  const base = {
    period: "month",
    totalCalls: 50,
    greetingHangups: 1,
    midCallDropoffs: 1,
    askedForHuman: 1,
    unbookedMessages: 1,
    newPatients: 4,
    existingPatients: 4,
    monthlyFee: 200,
    callbackMinutes: 6,
    hourlyRate: 20
  };
  const greeting = ACFA.calc(Object.assign({}, base, { greetingHangups: 9 }));
  assert.equal(greeting.diagnosis.id, "greeting");
  assert.equal(greeting.diagnosis.label, "Greeting Hang-Up");
  assert.ok(greeting.diagnosis.cause.indexOf("intro") !== -1);

  const drop = ACFA.calc(Object.assign({}, base, { midCallDropoffs: 8 }));
  assert.equal(drop.diagnosis.id, "dropoff");
  assert.equal(drop.diagnosis.label, "Mid-Call Drop-Off / Latency");
  assert.ok(drop.diagnosis.cause.toLowerCase().indexOf("silent") !== -1 || drop.diagnosis.cause.indexOf("Dead air") !== -1);

  const transfer = ACFA.calc(Object.assign({}, base, { askedForHuman: 7 }));
  assert.equal(transfer.diagnosis.id, "transfer");
  assert.equal(transfer.diagnosis.label, "Missing Live Transfer");
  assert.ok(transfer.diagnosis.cause.indexOf("transferred") !== -1);

  const message = ACFA.calc(Object.assign({}, base, { unbookedMessages: 11 }));
  assert.equal(message.diagnosis.id, "message");
  assert.equal(message.diagnosis.label, "Message-Only Loop / No PMS Write-Back");
  assert.ok(message.diagnosis.cause.indexOf("practice software") !== -1);

  const tie = ACFA.diagnose({
    greetingHangups: 5,
    midCallDropoffs: 2,
    askedForHuman: 5,
    unbookedMessages: 5
  });
  assert.equal(tie.id, "greeting");
  assert.equal(tie.count, 5);

  const laterTie = ACFA.diagnose({
    greetingHangups: 1,
    midCallDropoffs: 4,
    askedForHuman: 4,
    unbookedMessages: 3
  });
  assert.equal(laterTie.id, "dropoff");

  const none = ACFA.diagnose({
    greetingHangups: 0,
    midCallDropoffs: 0,
    askedForHuman: 0,
    unbookedMessages: 0
  });
  assert.equal(none.id, "none");
  assert.equal(none.count, 0);
});

test("negative and invalid inputs are clamped to zero", () => {
  assert.equal(ACFA.clampNonNeg(-4), 0);
  assert.equal(ACFA.clampNonNeg("-12"), 0);
  assert.equal(ACFA.clampNonNeg("nope"), 0);
  assert.equal(ACFA.clampNonNeg(""), 0);
  assert.equal(ACFA.clampNonNeg("  "), 0);
  assert.equal(ACFA.clampNonNeg(null), 0);
  assert.equal(ACFA.clampNonNeg(undefined), 0);
  assert.equal(ACFA.clampNonNeg(NaN), 0);
  assert.equal(ACFA.clampNonNeg(Infinity), 0);
  assert.equal(ACFA.clampNonNeg(-Infinity), 0);
  assert.equal(ACFA.clampNonNeg("7.5"), 7.5);
  assert.equal(ACFA.normalizePeriod("MONTH"), "month");
  assert.equal(ACFA.normalizePeriod("week"), "week");
  assert.equal(ACFA.normalizePeriod("quarter"), "week");
  assert.equal(ACFA.normalizePeriod(""), "week");

  const r = ACFA.calc({
    period: "fortnight",
    totalCalls: -80,
    greetingHangups: -3,
    midCallDropoffs: "bad",
    askedForHuman: "",
    unbookedMessages: null,
    newPatients: -2,
    existingPatients: "nope",
    monthlyFee: -300,
    callbackMinutes: -8,
    hourlyRate: "free"
  });
  assert.equal(r.period, "week");
  assert.equal(r.totalCalls, 0);
  assert.equal(r.greetingHangups, 0);
  assert.equal(r.midCallDropoffs, 0);
  assert.equal(r.askedForHuman, 0);
  assert.equal(r.unbookedMessages, 0);
  assert.equal(r.newPatients, 0);
  assert.equal(r.existingPatients, 0);
  assert.equal(r.monthlyFee, 0);
  assert.equal(r.callbackMinutes, 0);
  assert.equal(r.hourlyRate, 0);
  assert.equal(r.completionRate, null);
  assert.equal(r.costPerNewPatient, null);
  assert.equal(r.laborCost, 0);
  finiteResult(r);

  const mixed = ACFA.calc({
    period: "month",
    totalCalls: 10,
    greetingHangups: -1,
    midCallDropoffs: 2,
    askedForHuman: -9,
    unbookedMessages: 1,
    newPatients: 3,
    existingPatients: 1,
    monthlyFee: -50,
    callbackMinutes: 6,
    hourlyRate: -22
  });
  assert.equal(mixed.greetingHangups, 0);
  assert.equal(mixed.askedForHuman, 0);
  assert.equal(mixed.monthlyFee, 0);
  assert.equal(mixed.hourlyRate, 0);
  assert.equal(mixed.diagnosis.id, "dropoff");
  assert.equal(mixed.laborCost, 0);
  close(mixed.completionRate, 0.4, "mixed completion");
  finiteResult(mixed);
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf('name="viewport"') !== -1);
  assert.ok(html.indexOf("AI Receptionist Call-Log Failure Audit") !== -1);
  assert.ok(html.indexOf("Load sample clinic log") !== -1);
  assert.ok(html.indexOf("Copy audit summary") !== -1);
  assert.ok(html.indexOf("Week (×4.33/mo)") !== -1);
  assert.ok(html.indexOf("Month (×1/mo)") !== -1);
  assert.ok(html.indexOf("Greeting hang-ups") !== -1);
  assert.ok(html.indexOf("Mid-call silent drop-offs") !== -1);
  assert.ok(html.indexOf("no live transfer available") !== -1);
  assert.ok(html.indexOf("Unbooked messages taken") !== -1);
  assert.ok(html.indexOf("Educational disclaimer") !== -1);
  assert.ok(html.indexOf("based solely on the numbers entered and are not vendor benchmarks") !== -1);
  assert.ok(html.indexOf('href="../ai-receptionist-scorecard/"') !== -1);
  assert.ok(html.indexOf('href="../dental-missed-call-cost/"') !== -1);
  assert.ok(html.indexOf('href="../dental-pms-ai-check/"') !== -1);
  assert.ok(html.indexOf('href="../dental-front-desk-cost/"') !== -1);
  assert.ok(html.indexOf('href="../first-ring/"') !== -1);
  assert.ok(html.indexOf('property="og:image"') !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/og.png") !== -1);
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
  assert.deepEqual(srcs, ["audit.js"]);

  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ld, "JSON-LD");
  const data = JSON.parse(ld[1]);
  assert.ok(Array.isArray(data["@graph"]));
  const app = data["@graph"].find((n) => n["@type"] === "WebApplication");
  const faq = data["@graph"].find((n) => n["@type"] === "FAQPage");
  assert.ok(app);
  assert.equal(app.url, "https://akiba-labs.github.io/ai-call-failure-audit/");
  assert.equal(app.offers.price, "0");
  assert.ok(faq);
  assert.equal(faq.mainEntity.length, 4);
  assert.equal(faq.mainEntity[3].name, "Is anything stored?");
  assert.ok(faq.mainEntity[3].acceptedAnswer.text.indexOf("browser") !== -1);

  function valueOf(id) {
    const m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
    assert.ok(m, "missing input " + id);
    const v = m[0].match(/value="([^"]*)"/);
    assert.ok(v, id + " value");
    return v[1];
  }
  assert.equal(Number(valueOf("totalCalls")), ACFA.SAMPLE.totalCalls);
  assert.equal(Number(valueOf("greetingHangups")), ACFA.SAMPLE.greetingHangups);
  assert.equal(Number(valueOf("midCallDropoffs")), ACFA.SAMPLE.midCallDropoffs);
  assert.equal(Number(valueOf("askedForHuman")), ACFA.SAMPLE.askedForHuman);
  assert.equal(Number(valueOf("unbookedMessages")), ACFA.SAMPLE.unbookedMessages);
  assert.equal(Number(valueOf("newPatients")), ACFA.SAMPLE.newPatients);
  assert.equal(Number(valueOf("existingPatients")), ACFA.SAMPLE.existingPatients);
  assert.equal(Number(valueOf("monthlyFee")), ACFA.SAMPLE.monthlyFee);
  assert.equal(Number(valueOf("callbackMinutes")), ACFA.SAMPLE.callbackMinutes);
  assert.equal(Number(valueOf("hourlyRate")), ACFA.SAMPLE.hourlyRate);

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 55);
  assert.ok(index.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/") !== -1);
  assert.ok(index.indexOf('"position":53') !== -1);
  assert.ok(index.indexOf("Search 55 tools") !== -1);
  assert.ok(index.indexOf("55 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/") !== -1);
  assert.ok(dentalSection.indexOf("AI Receptionist Call-Log Failure Audit") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/ai-call-failure-audit/") !== -1);
});
