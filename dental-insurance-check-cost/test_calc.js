/* Math checks for the dental insurance verification time and denial-cost calculator.
   Run: node --test dental-insurance-check-cost/test_calc.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const DICC = require("./calc.js");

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
    "monthlyScheduled", "monthlyVerifications", "minutesPerCheck", "loadedHourly",
    "verificationHours", "reworkHours", "totalHours", "lowHours", "highHours",
    "verificationCost", "reworkCost", "totalCost", "lowCost", "highCost",
    "annualHours", "annualCost", "laborSaved", "netMonthly", "breakEvenToolCost"
  ].forEach(function (k) {
    assert.equal(typeof r[k], "number", k);
    assert.ok(Number.isFinite(r[k]), k + " " + r[k]);
  });
}

test("defaults and exported constants", () => {
  assert.equal(DICC.RANGE, 0.25);
  assert.equal(DICC.MONTHS_PER_YEAR, 12);
  assert.equal(DICC.DEFAULTS.minuteMode, "split");
  assert.equal(DICC.DEFAULTS.dailyPatients, 20);
  assert.equal(DICC.DEFAULTS.daysPerMonth, 20);
  assert.equal(DICC.DEFAULTS.needsCheckPct, 80);
  assert.equal(DICC.DEFAULTS.portalSharePct, 70);
  assert.equal(DICC.DEFAULTS.portalMinutes, 8);
  assert.equal(DICC.DEFAULTS.phoneMinutes, 20);
  assert.equal(DICC.DEFAULTS.averageMinutes, 12);
  assert.equal(DICC.DEFAULTS.hourlyWage, 22);
  assert.equal(DICC.DEFAULTS.burdenPct, 25);
  assert.equal(DICC.DEFAULTS.monthlyDenials, 8);
  assert.equal(DICC.DEFAULTS.reworkMinutes, 25);
  assert.equal(DICC.DEFAULTS.toolMonthlyCost, 150);
  assert.equal(DICC.DEFAULTS.timeSavedPct, 50);
  assert.equal(DICC.WORKFLOW.length, 3);
  assert.deepEqual(DICC.WORKFLOW.map((t) => t.id), ["portal", "edi", "phone"]);
});

test("split defaults: hours, loaded wage, labor, range, and break-even", () => {
  const r = DICC.calc(DICC.DEFAULTS);
  finiteResult(r);
  assert.equal(r.minuteMode, "split");
  assert.equal(r.monthlyScheduled, 400);
  assert.equal(r.monthlyVerifications, 320);
  close(r.minutesPerCheck, 0.7 * 8 + 0.3 * 20, "minutes");
  close(r.verificationHours, 320 * 11.6 / 60, "ver hours");
  close(r.reworkHours, 8 * 25 / 60, "rework hours");
  close(r.totalHours, r.verificationHours + r.reworkHours, "total hours");
  close(r.loadedHourly, 22 * 1.25, "loaded");
  close(r.verificationCost, r.verificationHours * 27.5, "ver cost");
  close(r.reworkCost, r.reworkHours * 27.5, "rework cost");
  close(r.totalCost, r.verificationCost + r.reworkCost, "total cost");
  close(r.annualHours, r.totalHours * 12, "annual hours");
  close(r.annualCost, r.totalCost * 12, "annual cost");
  close(r.lowHours, r.totalHours * 0.75, "low hours");
  close(r.highHours, r.totalHours * 1.25, "high hours");
  close(r.lowCost, r.totalCost * 0.75, "low cost");
  close(r.highCost, r.totalCost * 1.25, "high cost");
  close(r.laborSaved, r.totalCost * 0.5, "saved");
  close(r.breakEvenToolCost, r.laborSaved, "be tool");
  close(r.breakEvenTimeSavedPct, 150 / r.totalCost * 100, "be pct");
  close(r.netMonthly, r.laborSaved - 150, "net");
  assert.equal(r.canBreakEven, true);
  assert.equal(r.paysBack, true);
  assert.equal(DICC.money(r.loadedHourly), "$27.50");
  assert.ok(r.plain.join(" ").indexOf("÷ 60") !== -1);
  assert.ok(r.plain.join(" ").indexOf("25% down") !== -1);
  assert.ok(r.plain.join(" ").indexOf("example assumption") !== -1);
  assert.ok(r.plain.join(" ").indexOf("published average") !== -1);
  assert.ok(r.summary.indexOf("Portal batch check") !== -1);
  assert.ok(r.summary.indexOf("EDI 270-271") !== -1);
  assert.ok(r.summary.indexOf("non-EDI payers") !== -1);
  assert.ok(r.summary.indexOf("Not billing, legal, or HIPAA compliance advice") !== -1);
});

test("average mode ignores the portal/phone split", () => {
  const r = DICC.calc({
    minuteMode: "average",
    dailyPatients: 10,
    daysPerMonth: 10,
    needsCheckPct: 50,
    portalSharePct: 0,
    portalMinutes: 99,
    phoneMinutes: 99,
    averageMinutes: 12,
    hourlyWage: 20,
    burdenPct: 0,
    monthlyDenials: 0,
    reworkMinutes: 40,
    toolMonthlyCost: 0,
    timeSavedPct: 0
  });
  finiteResult(r);
  assert.equal(r.minuteMode, "average");
  assert.equal(r.monthlyVerifications, 50);
  assert.equal(r.minutesPerCheck, 12);
  assert.equal(r.portalSharePct, null);
  close(r.verificationHours, 50 * 12 / 60, "avg hours");
  assert.equal(r.reworkHours, 0);
  close(r.totalCost, 10 * 20, "cost");
  assert.ok(r.plain.join(" ").indexOf("split is not used") !== -1);
});

test("0% needing a check leaves verification at 0 and still counts denial rework", () => {
  const r = DICC.calc({
    minuteMode: "split",
    dailyPatients: 20,
    daysPerMonth: 20,
    needsCheckPct: 0,
    portalSharePct: 70,
    portalMinutes: 8,
    phoneMinutes: 20,
    hourlyWage: 22,
    burdenPct: 25,
    monthlyDenials: 8,
    reworkMinutes: 25,
    toolMonthlyCost: 150,
    timeSavedPct: 50
  });
  finiteResult(r);
  assert.equal(r.monthlyVerifications, 0);
  assert.equal(r.verificationHours, 0);
  assert.equal(r.verificationCost, 0);
  close(r.reworkHours, 8 * 25 / 60, "rework still counted");
  close(r.totalHours, r.reworkHours, "only rework");
  close(r.totalCost, r.reworkCost, "only rework cost");
  assert.ok(r.sentence.indexOf("Denial rework is still counted") !== -1);
});

test("0 denials leaves rework at 0 and still counts verification", () => {
  const r = DICC.calc({
    minuteMode: "split",
    dailyPatients: 10,
    daysPerMonth: 10,
    needsCheckPct: 100,
    portalSharePct: 100,
    portalMinutes: 6,
    phoneMinutes: 30,
    hourlyWage: 30,
    burdenPct: 0,
    monthlyDenials: 0,
    reworkMinutes: 25,
    toolMonthlyCost: 0,
    timeSavedPct: 40
  });
  finiteResult(r);
  assert.equal(r.monthlyVerifications, 100);
  close(r.verificationHours, 10, "all portal");
  assert.equal(r.reworkHours, 0);
  assert.equal(r.reworkCost, 0);
  close(r.totalCost, 300, "verification only");
  assert.ok(r.sentence.indexOf("No denials are entered") !== -1);
});

test("0% needing a check and 0 denials is a real zero, not a divide-by-zero", () => {
  const r = DICC.calc({
    minuteMode: "average",
    dailyPatients: 15,
    daysPerMonth: 18,
    needsCheckPct: 0,
    averageMinutes: 10,
    hourlyWage: 25,
    burdenPct: 20,
    monthlyDenials: 0,
    reworkMinutes: 30,
    toolMonthlyCost: 0,
    timeSavedPct: 50
  });
  finiteResult(r);
  assert.equal(r.totalHours, 0);
  assert.equal(r.totalCost, 0);
  assert.equal(r.lowCost, 0);
  assert.equal(r.highCost, 0);
  assert.equal(r.breakEvenTimeSavedPct, 0);
  assert.equal(r.canBreakEven, true);
  assert.equal(r.paysBack, true);
  assert.ok(r.sentence.indexOf("are 0") !== -1);
});

test("break-even edge cases: zero tool cost, tool above labor, labor zero with a paid tool", () => {
  const zeroTool = DICC.calc({
    minuteMode: "average",
    dailyPatients: 10,
    daysPerMonth: 10,
    needsCheckPct: 100,
    averageMinutes: 6,
    hourlyWage: 20,
    burdenPct: 0,
    monthlyDenials: 0,
    reworkMinutes: 0,
    toolMonthlyCost: 0,
    timeSavedPct: 25
  });
  finiteResult(zeroTool);
  close(zeroTool.totalCost, 200, "labor");
  assert.equal(zeroTool.breakEvenTimeSavedPct, 0);
  assert.equal(zeroTool.canBreakEven, true);
  assert.equal(zeroTool.paysBack, true);
  close(zeroTool.laborSaved, 50, "25% of 200");
  close(zeroTool.netMonthly, 50, "tool is 0");
  assert.ok(zeroTool.breakEvenNote.indexOf("tool cost is 0") !== -1);

  const tooExpensive = DICC.calc({
    minuteMode: "average",
    dailyPatients: 10,
    daysPerMonth: 10,
    needsCheckPct: 100,
    averageMinutes: 6,
    hourlyWage: 20,
    burdenPct: 0,
    monthlyDenials: 0,
    reworkMinutes: 0,
    toolMonthlyCost: 250,
    timeSavedPct: 100
  });
  finiteResult(tooExpensive);
  close(tooExpensive.totalCost, 200, "labor");
  close(tooExpensive.breakEvenTimeSavedPct, 125, "needs 125%");
  assert.equal(tooExpensive.canBreakEven, false);
  assert.equal(tooExpensive.paysBack, false);
  assert.ok(tooExpensive.breakEvenNote.indexOf("above 100%") !== -1);

  const shortShare = DICC.calc({
    minuteMode: "average",
    dailyPatients: 10,
    daysPerMonth: 10,
    needsCheckPct: 100,
    averageMinutes: 6,
    hourlyWage: 20,
    burdenPct: 0,
    monthlyDenials: 0,
    reworkMinutes: 0,
    toolMonthlyCost: 80,
    timeSavedPct: 20
  });
  finiteResult(shortShare);
  close(shortShare.breakEvenTimeSavedPct, 40, "80/200");
  assert.equal(shortShare.canBreakEven, true);
  assert.equal(shortShare.paysBack, false);
  close(shortShare.netMonthly, 40 - 80, "short");
  assert.ok(shortShare.breakEvenNote.indexOf("below the break-even") !== -1);

  const noLabor = DICC.calc({
    minuteMode: "split",
    dailyPatients: 0,
    daysPerMonth: 20,
    needsCheckPct: 80,
    portalSharePct: 70,
    portalMinutes: 8,
    phoneMinutes: 20,
    hourlyWage: 22,
    burdenPct: 25,
    monthlyDenials: 0,
    reworkMinutes: 25,
    toolMonthlyCost: 150,
    timeSavedPct: 50
  });
  finiteResult(noLabor);
  assert.equal(noLabor.totalCost, 0);
  assert.equal(noLabor.breakEvenTimeSavedPct, null);
  assert.equal(noLabor.canBreakEven, false);
  assert.equal(noLabor.paysBack, false);
  assert.ok(noLabor.plain.join(" ").indexOf("divided by zero") !== -1);
  assert.ok(noLabor.summary.indexOf("not a number") !== -1);
});

test("blank inputs are zeros; negatives and bad percents error", () => {
  const blank = DICC.calc({
    minuteMode: "split",
    dailyPatients: "",
    daysPerMonth: " ",
    needsCheckPct: null,
    portalSharePct: "",
    portalMinutes: undefined,
    phoneMinutes: "  ",
    hourlyWage: "",
    burdenPct: "",
    monthlyDenials: "",
    reworkMinutes: "",
    toolMonthlyCost: "",
    timeSavedPct: ""
  });
  finiteResult(blank);
  assert.equal(blank.totalHours, 0);
  assert.equal(blank.totalCost, 0);

  const empty = DICC.calc();
  finiteResult(empty);
  assert.equal(empty.minuteMode, "split");
  assert.equal(empty.totalCost, 0);

  assert.ok(DICC.calc({ dailyPatients: -1, daysPerMonth: 1, needsCheckPct: 0, portalSharePct: 0, portalMinutes: 0, phoneMinutes: 0, hourlyWage: 0, burdenPct: 0, monthlyDenials: 0, reworkMinutes: 0, toolMonthlyCost: 0, timeSavedPct: 0 }).error.indexOf("cannot be negative") !== -1);
  assert.ok(DICC.calc({ dailyPatients: "nope", daysPerMonth: 1, needsCheckPct: 0, portalSharePct: 0, portalMinutes: 0, phoneMinutes: 0, hourlyWage: 0, burdenPct: 0, monthlyDenials: 0, reworkMinutes: 0, toolMonthlyCost: 0, timeSavedPct: 0 }).error.indexOf("Daily scheduled patients") !== -1);
  assert.ok(DICC.calc({ dailyPatients: 1, daysPerMonth: 1, needsCheckPct: 101, portalSharePct: 0, portalMinutes: 0, phoneMinutes: 0, hourlyWage: 0, burdenPct: 0, monthlyDenials: 0, reworkMinutes: 0, toolMonthlyCost: 0, timeSavedPct: 0 }).error.indexOf("0 to 100") !== -1);
  assert.ok(DICC.calc({ minuteMode: "split", dailyPatients: 1, daysPerMonth: 1, needsCheckPct: 10, portalSharePct: 50, portalMinutes: 5, phoneMinutes: 5, hourlyWage: 10, burdenPct: 0, monthlyDenials: 0, reworkMinutes: 0, toolMonthlyCost: 0, timeSavedPct: 101 }).error.indexOf("Time-saved") !== -1);

  const tooBig = DICC.calc({
    dailyPatients: 1e308,
    daysPerMonth: 1e308,
    needsCheckPct: 100,
    portalSharePct: 50,
    portalMinutes: 10,
    phoneMinutes: 10,
    hourlyWage: 10,
    burdenPct: 0,
    monthlyDenials: 0,
    reworkMinutes: 0,
    toolMonthlyCost: 0,
    timeSavedPct: 0
  });
  assert.ok(tooBig.error);
  assert.equal(JSON.stringify(tooBig).indexOf("NaN"), -1);
});

test("page, hub, sitemap, and llms.txt", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/") !== -1);
  assert.ok(html.indexOf('rel="canonical"') !== -1);
  assert.ok(html.indexOf("Dental Insurance Verification Time") !== -1);
  assert.ok(html.indexOf("editable estimate") !== -1);
  assert.ok(html.indexOf("Copy summary") !== -1);
  assert.ok(html.indexOf("Copy workflow checklist") !== -1);
  assert.ok(html.indexOf("Portal batch check") !== -1);
  assert.ok(html.indexOf("EDI 270-271") !== -1);
  assert.ok(html.indexOf("non-EDI payers") !== -1);
  assert.ok(html.indexOf("Not billing, legal, or HIPAA compliance advice") !== -1);
  assert.ok(html.indexOf("user-entered estimates") !== -1);
  assert.ok(html.indexOf('href="../dental-front-desk-cost/"') !== -1);
  assert.ok(html.indexOf('href="../dental-pms-ai-check/"') !== -1);
  assert.ok(html.indexOf('href="../dental-missed-call-cost/"') !== -1);
  assert.ok(html.indexOf('href="../ai-call-failure-audit/"') !== -1);
  assert.ok(html.indexOf('href="../first-ring/"') !== -1);
  assert.ok(html.indexOf("../first-ring/#audit") !== -1);
  assert.ok(html.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/og.png") !== -1);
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
  assert.equal(app.url, "https://akiba-labs.github.io/dental-insurance-check-cost/");
  assert.equal(app.offers.price, "0");
  assert.ok(faq);
  assert.equal(faq.mainEntity.length, 5);
  assert.equal(faq.mainEntity[4].name, "Is anything stored?");
  assert.ok(faq.mainEntity[0].acceptedAnswer.text.indexOf("divided by 60") !== -1);

  function valueOf(id) {
    const m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
    assert.ok(m, "missing input " + id);
    const v = m[0].match(/value="([^"]*)"/);
    assert.ok(v, id + " value");
    return v[1];
  }
  assert.equal(Number(valueOf("dailyPatients")), DICC.DEFAULTS.dailyPatients);
  assert.equal(Number(valueOf("daysPerMonth")), DICC.DEFAULTS.daysPerMonth);
  assert.equal(Number(valueOf("needsCheckPct")), DICC.DEFAULTS.needsCheckPct);
  assert.equal(Number(valueOf("portalSharePct")), DICC.DEFAULTS.portalSharePct);
  assert.equal(Number(valueOf("portalMinutes")), DICC.DEFAULTS.portalMinutes);
  assert.equal(Number(valueOf("phoneMinutes")), DICC.DEFAULTS.phoneMinutes);
  assert.equal(Number(valueOf("averageMinutes")), DICC.DEFAULTS.averageMinutes);
  assert.equal(Number(valueOf("hourlyWage")), DICC.DEFAULTS.hourlyWage);
  assert.equal(Number(valueOf("burdenPct")), DICC.DEFAULTS.burdenPct);
  assert.equal(Number(valueOf("monthlyDenials")), DICC.DEFAULTS.monthlyDenials);
  assert.equal(Number(valueOf("reworkMinutes")), DICC.DEFAULTS.reworkMinutes);
  assert.equal(Number(valueOf("toolMonthlyCost")), DICC.DEFAULTS.toolMonthlyCost);
  assert.equal(Number(valueOf("timeSavedPct")), DICC.DEFAULTS.timeSavedPct);

  const root = path.join(__dirname, "..");
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cards = index.split('class="card"').length - 1;
  const items = index.split('"@type":"ListItem"').length - 1;
  assert.equal(cards, items);
  assert.equal(cards, 54);
  assert.ok(index.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/") !== -1);
  assert.ok(index.indexOf('"position":54') !== -1);
  assert.ok(index.indexOf("Search 54 tools") !== -1);
  assert.ok(index.indexOf("54 free, no-signup") !== -1);
  const dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
  assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/") !== -1);
  assert.ok(dentalSection.indexOf("Dental Insurance Verification Time") !== -1);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/") !== -1);
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/") !== -1);
  assert.ok(llms.indexOf("## Dental clinics") !== -1);
  const dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
  assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-insurance-check-cost/") !== -1);
});
