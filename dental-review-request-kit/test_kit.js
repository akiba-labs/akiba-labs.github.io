/* Message and cadence checks for the dental review-request kit.
   Run: node dental-review-request-kit/test_kit.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var KIT = require("./kit.js");

var BANNED = ["if you were happy", "positive", "5 star", "discount", "free", "reward"];

function assertClean(text, label) {
  var low = String(text).toLowerCase();
  BANNED.forEach(function (phrase) {
    assert.strictEqual(low.indexOf(phrase), -1, (label || "") + " contains " + phrase + ": " + text);
  });
}

function assertLinkFirst(text, link) {
  var at = text.indexOf(link);
  assert.ok(at >= 0, "missing link in " + text);
  var problem = text.indexOf("If something went wrong");
  if (problem >= 0) assert.ok(at < problem, "problem line sits before the link");
}

assert.strictEqual(KIT.SMS_LIMIT, 160);
assert.strictEqual(KIT.DEFAULTS.practiceName, "Sunny Pine Dental");
assert.strictEqual(KIT.DEFAULTS.firstName, "Maya");
assert.strictEqual(KIT.DEFAULTS.reviewLink, "https://g.page/r/ExampleReviewLink");
assert.strictEqual(KIT.DEFAULTS.channel, "sms");
assert.strictEqual(KIT.DEFAULTS.tone, "warm");
assert.strictEqual(KIT.DEFAULTS.includeRecovery, true);
assert.strictEqual(KIT.DEFAULTS.appointmentsPerWeek, 40);
assert.strictEqual(KIT.DEFAULTS.askingRatePct, 100);
assert.strictEqual(KIT.DEFAULTS.responseRatePct, 10);
assert.strictEqual(KIT.DEFAULTS.weeksPerMonth, 4.33);
assert.strictEqual(KIT.DEFAULTS.currentCount, 20);
assert.strictEqual(KIT.DEFAULTS.currentAverage, 4.2);
assert.strictEqual(KIT.DEFAULTS.targetAverage, 4.6);
assert.strictEqual(KIT.DEFAULTS.assumedNewStars, 5);

assert.deepStrictEqual(KIT.checkLink("https://g.page/r/ExampleReviewLink"), {
  ok: true,
  google: true,
  value: "https://g.page/r/ExampleReviewLink",
  warning: ""
});
assert.strictEqual(KIT.checkLink("https://www.g.page/r/abc").google, true);
assert.strictEqual(KIT.checkLink("https://maps.app.goo.gl/abcdefghij").google, true);
assert.strictEqual(KIT.checkLink("https://search.google.com/local/writereview?placeid=ChIJtestPlaceId").google, true);
assert.strictEqual(KIT.checkLink("HTTPS://G.PAGE/r/AbC").google, true);
assert.strictEqual(KIT.checkLink("https://search.google.com/local/writereview").google, false);
assert.strictEqual(KIT.checkLink("https://search.google.com/local/writereview?placeid=").google, false);
assert.strictEqual(KIT.checkLink("https://g.page/").google, false);
assert.strictEqual(KIT.checkLink("https://maps.app.goo.gl/").google, false);
assert.strictEqual(KIT.checkLink("https://www.google.com/maps/place/Dentist").ok, true);
assert.strictEqual(KIT.checkLink("https://www.google.com/maps/place/Dentist").google, false);
assert.ok(KIT.checkLink("https://example.com/review").warning);
assert.ok(KIT.checkLink("http://g.page/r/abc").warning);
assert.strictEqual(KIT.checkLink("http://g.page/r/abc").ok, false);
assert.ok(KIT.checkLink("not a link").warning);
assert.strictEqual(KIT.checkLink("").ok, false);
assert.ok(KIT.checkLink("").warning);
assert.strictEqual(KIT.checkLink("javascript:alert(1)").ok, false);

var built = KIT.build(KIT.DEFAULTS);
assert.strictEqual(built.error, "");
assert.strictEqual(built.link.warning, "");
assert.strictEqual(built.messages.length, 4);
var ids = built.messages.map(function (m) { return m.id; });
assert.deepStrictEqual(ids, ["sms-short", "sms-long", "email", "card"]);
built.messages.forEach(function (m) {
  assertLinkFirst(m.text, KIT.DEFAULTS.reviewLink);
  assertClean(m.text, m.id);
  assert.ok(m.text.indexOf("If something went wrong") >= 0, m.id + " recovery");
  if (m.channel === "sms") assert.ok(m.primary);
  else assert.strictEqual(m.primary, false);
});
var short = built.messages[0];
assert.ok(short.chars <= 160, "default short " + short.chars);
assert.strictEqual(short.overLimit, false);
assert.ok(short.text.indexOf("Reply STOP to opt out.") >= 0);
assert.ok(built.messages[1].text.indexOf("Reply STOP to opt out.") >= 0);
assert.strictEqual(built.messages[2].text.indexOf("Reply STOP"), -1);
assert.ok(built.messages[2].text.indexOf("Please leave a Google review for Sunny Pine Dental") === 0);
assert.ok(built.messages[3].text.indexOf("Scan the QR code") >= 0);

["warm", "brief"].forEach(function (tone) {
  [true, false].forEach(function (recovery) {
    ["sms", "email", "card"].forEach(function (channel) {
      var result = KIT.build({
        practiceName: "A".repeat(30),
        firstName: "B".repeat(30),
        reviewLink: "https://g.page/r/ExampleReviewLink",
        channel: channel,
        tone: tone,
        includeRecovery: recovery,
        appointmentsPerWeek: 40,
        askingRatePct: 100,
        responseRatePct: 10,
        weeksPerMonth: 4.33,
        currentCount: 20,
        currentAverage: 4.2,
        targetAverage: 4.6,
        assumedNewStars: 5
      });
      assert.strictEqual(result.error, "");
      assert.strictEqual(result.messages.length, 4);
      result.messages.forEach(function (m) {
        assertLinkFirst(m.text, "https://g.page/r/ExampleReviewLink");
        assertClean(m.text, tone + " " + channel + " " + m.id);
        assert.strictEqual(m.text.indexOf("A".repeat(30)) >= 0 || m.id === "sms-short", true);
      });
      var sms = result.messages[0];
      assert.ok(sms.chars <= 160, tone + " short " + sms.chars + " " + sms.text);
      assert.strictEqual(sms.overLimit, false);
      assert.ok(sms.text.indexOf("Reply STOP to opt out.") >= 0);
      if (recovery) {
        assert.ok(result.messages[1].text.indexOf("If something went wrong") > result.messages[1].text.indexOf("https://"));
        assert.ok(result.messages[2].text.indexOf("If something went wrong") > result.messages[2].text.indexOf("https://"));
        assert.ok(result.messages[3].text.indexOf("If something went wrong") > result.messages[3].text.indexOf("https://"));
      } else {
        result.messages.forEach(function (m) {
          assert.strictEqual(m.text.indexOf("If something went wrong"), -1);
        });
      }
    });
  });
});

var n;
for (n = 1; n <= 30; n++) {
  ["https://g.page/r/ExampleReviewLink", "https://maps.app.goo.gl/abcdefghij", "https://search.google.com/local/writereview?placeid=ChIJtestPlaceId"].forEach(function (link) {
    var result = KIT.build({
      practiceName: "P".repeat(n),
      firstName: "F".repeat(n),
      reviewLink: link,
      channel: "sms",
      tone: "warm",
      includeRecovery: true,
      appointmentsPerWeek: 1,
      askingRatePct: 100,
      responseRatePct: 10,
      weeksPerMonth: 4,
      currentCount: 1,
      currentAverage: 4,
      targetAverage: 4.5,
      assumedNewStars: 5
    });
    var sms = result.messages[0];
    assert.ok(sms.text.indexOf(link) >= 0);
    assert.ok(sms.chars <= 160, "len " + n + " chars " + sms.chars + " " + link);
    assertClean(sms.text, "len " + n);
  });
}

var other = KIT.build({
  practiceName: "Harbor Dental",
  firstName: "",
  reviewLink: "  https://example.com/not-google  ",
  channel: "email",
  tone: "brief",
  includeRecovery: true,
  appointmentsPerWeek: 10,
  askingRatePct: 100,
  responseRatePct: 10,
  weeksPerMonth: 4,
  currentCount: 5,
  currentAverage: 4,
  targetAverage: 4.5,
  assumedNewStars: 5
});
assert.strictEqual(other.link.ok, true);
assert.strictEqual(other.link.google, false);
assert.ok(other.link.warning);
other.messages.forEach(function (m) {
  assert.ok(m.text.indexOf("https://example.com/not-google") >= 0);
  assertClean(m.text, "non-google");
});
assert.strictEqual(other.messages[2].primary, true);
assert.ok(other.messages[1].text.indexOf("Harbor Dental") >= 0);
assert.strictEqual(other.messages[1].text.indexOf("It's Maya"), -1);

var bad = KIT.build({
  practiceName: "Harbor Dental",
  reviewLink: "http://g.page/r/abc",
  appointmentsPerWeek: 10,
  askingRatePct: 50,
  responseRatePct: 20,
  weeksPerMonth: 4,
  currentCount: 10,
  currentAverage: 4,
  targetAverage: 4.5,
  assumedNewStars: 5
});
assert.ok(bad.link.warning);
assert.strictEqual(bad.link.ok, false);
assert.strictEqual(bad.messages.length, 0);

var longLink = "https://g.page/r/" + "a".repeat(180);
var longMsg = KIT.build(Object.assign({}, KIT.DEFAULTS, { reviewLink: longLink }));
assert.strictEqual(longMsg.messages[0].overLimit, true);
assert.ok(longMsg.messages[0].text.indexOf(longLink) >= 0);
assert.ok(longMsg.messages[0].chars > 160);

/* 40 × 50% × 20% × 4 weeks = 16 reviews/month.
   Months = 10 × (4.5 − 4) / (16 × (5 − 4.5)) = 0.625. */
var sample = KIT.cadence(KIT.SAMPLE_CADENCE);
assert.strictEqual(sample.error, "");
assert.strictEqual(sample.reviewsPerWeek, 4);
assert.strictEqual(sample.reviewsPerMonth, 16);
assert.strictEqual(sample.months, 0.625);
assert.strictEqual(sample.reason, "ok");
assert.ok(sample.plain.join(" ").indexOf("0.625") >= 0);
assert.ok(sample.plain.join(" ").indexOf("example assumption") >= 0);
assert.ok(sample.plain.join(" ").indexOf("not a forecast") >= 0);

var defs = KIT.cadence(KIT.DEFAULTS);
assert.strictEqual(defs.error, "");
var perMonth = 40 * 1 * 0.1 * 4.33;
assert.ok(Math.abs(defs.reviewsPerMonth - perMonth) < 1e-9);
var months = (20 * (4.6 - 4.2)) / (perMonth * (5 - 4.6));
assert.ok(Math.abs(defs.months - months) < 1e-9);
assert.strictEqual(defs.reason, "ok");

assert.strictEqual(KIT.cadence({
  appointmentsPerWeek: 10,
  askingRatePct: 0,
  responseRatePct: 50,
  weeksPerMonth: 4,
  currentCount: 10,
  currentAverage: 4,
  targetAverage: 4.5,
  assumedNewStars: 5
}).reason, "none");

assert.strictEqual(KIT.cadence({
  appointmentsPerWeek: 10,
  askingRatePct: 100,
  responseRatePct: 50,
  weeksPerMonth: 4,
  currentCount: 0,
  targetAverage: 4.5,
  assumedNewStars: 5
}).reason, "no-history");

assert.strictEqual(KIT.cadence({
  appointmentsPerWeek: 10,
  askingRatePct: 100,
  responseRatePct: 50,
  weeksPerMonth: 4,
  currentCount: 8,
  currentAverage: 4.5,
  targetAverage: 4.5,
  assumedNewStars: 5
}).months, 0);

assert.strictEqual(KIT.cadence({
  appointmentsPerWeek: 10,
  askingRatePct: 100,
  responseRatePct: 50,
  weeksPerMonth: 4,
  currentCount: 8,
  currentAverage: 4,
  targetAverage: 5,
  assumedNewStars: 5
}).reason, "approaches");

assert.strictEqual(KIT.cadence({
  appointmentsPerWeek: 10,
  askingRatePct: 100,
  responseRatePct: 50,
  weeksPerMonth: 4,
  currentCount: 8,
  currentAverage: 4.8,
  targetAverage: 4.2,
  assumedNewStars: 5
}).reason, "not-on-path");

assert.ok(KIT.cadence({ appointmentsPerWeek: -1, askingRatePct: 1, responseRatePct: 1, weeksPerMonth: 4, currentCount: 1, currentAverage: 4, targetAverage: 4.5, assumedNewStars: 5 }).error.indexOf("cannot be negative") >= 0);
assert.ok(KIT.cadence({ appointmentsPerWeek: 1, askingRatePct: 101, responseRatePct: 1, weeksPerMonth: 4, currentCount: 1, currentAverage: 4, targetAverage: 4.5, assumedNewStars: 5 }).error.indexOf("0 to 100") >= 0);
assert.ok(KIT.cadence({ appointmentsPerWeek: 1, askingRatePct: 10, responseRatePct: 10, weeksPerMonth: 4, currentCount: 1, currentAverage: 6, targetAverage: 4.5, assumedNewStars: 5 }).error.indexOf("1 to 5") >= 0);
assert.ok(KIT.build({ channel: "fax", reviewLink: KIT.DEFAULTS.reviewLink }).error);
assert.ok(KIT.build({ tone: "spicy", reviewLink: KIT.DEFAULTS.reviewLink }).error);

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf("https://akiba-labs.github.io/dental-review-request-kit/") !== -1);
assert.ok(html.indexOf("FAQPage") !== -1);
assert.ok(html.indexOf("Does every message ask in the same way?") !== -1);
assert.ok(html.indexOf("Can we offer anything for a review?") !== -1);
assert.ok(html.indexOf("How is the monthly review estimate calculated?") !== -1);
assert.ok(html.indexOf("Is anything stored?") !== -1);
assert.ok(html.indexOf("not legal, medical, or financial advice") !== -1);
assert.ok(html.indexOf('href="../first-ring/"') !== -1);
assert.ok(html.indexOf('href="../first-ring/#reviews"') !== -1);
assert.ok(html.indexOf('href="../review-reply/"') !== -1);
assert.ok(html.indexOf("Check your state dental board advertising rules.") !== -1);
assert.ok(html.indexOf("example assumption") !== -1);
assert.ok(html.indexOf("https://support.google.com/contributionpolicy/answer/7400114?hl=en") !== -1);
assert.ok(html.indexOf("https://support.google.com/business/answer/16816815?hl=en") !== -1);
assert.ok(html.indexOf("https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-465") !== -1);
assert.ok(html.indexOf("https://www.ecfr.gov/current/title-16/section-465.4") !== -1);
assert.ok(html.indexOf("https://www.ecfr.gov/current/title-16/section-465.7") !== -1);
assert.ok(html.indexOf("https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers") !== -1);
assert.ok(html.indexOf("https://www.ecfr.gov/current/title-47/section-64.1200") !== -1);
assert.ok(html.indexOf("https://api.ctia.org/wp-content/uploads/2023/05/230523-CTIA-Messaging-Principles-and-Best-Practices-FINAL.pdf") !== -1);
assert.ok(html.indexOf("https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/marketing/index.html") !== -1);
assert.ok(html.indexOf("https://www.hhs.gov/hipaa/for-professionals/compliance-enforcement/agreements/new-vision-ra-cap/index.html") !== -1);
assert.ok(html.indexOf("selectively solicit positive reviews") !== -1);
assert.ok(html.indexOf("16 CFR 465.4") !== -1);
assert.ok(html.indexOf("Reply STOP") !== -1);
assert.strictEqual(html.indexOf("google-analytics"), -1);
assert.strictEqual(html.indexOf("googletagmanager"), -1);
assert.strictEqual(html.indexOf("fetch("), -1);
assert.strictEqual(html.indexOf("XMLHttpRequest"), -1);
assert.strictEqual(html.indexOf("localStorage"), -1);
assert.strictEqual(html.indexOf("gumroad"), -1);
var srcs = [];
var srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
var srcMatch;
while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
assert.deepStrictEqual(srcs, ["kit.js"]);

var ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(ld, "FAQ JSON-LD");
var faq = JSON.parse(ld[1]);
assert.strictEqual(faq["@type"], "FAQPage");
assert.strictEqual(faq.mainEntity.length, 4);
assert.strictEqual(faq.mainEntity[0].name, "Does every message ask in the same way?");
assert.strictEqual(faq.mainEntity[3].name, "Is anything stored?");
assert.ok(faq.mainEntity[3].acceptedAnswer.text.indexOf("browser") >= 0);

function valueOf(id) {
  var m = html.match(new RegExp("<input[^>]*id=\"" + id + "\"[^>]*>"));
  assert.ok(m, "missing input " + id);
  var v = m[0].match(/value="([^"]*)"/);
  assert.ok(v, id + " value");
  return v[1];
}
assert.strictEqual(valueOf("practiceName"), KIT.DEFAULTS.practiceName);
assert.strictEqual(valueOf("firstName"), KIT.DEFAULTS.firstName);
assert.strictEqual(valueOf("reviewLink"), KIT.DEFAULTS.reviewLink);
assert.strictEqual(Number(valueOf("appointmentsPerWeek")), KIT.DEFAULTS.appointmentsPerWeek);
assert.strictEqual(Number(valueOf("askingRatePct")), KIT.DEFAULTS.askingRatePct);
assert.strictEqual(Number(valueOf("responseRatePct")), KIT.DEFAULTS.responseRatePct);
assert.strictEqual(Number(valueOf("weeksPerMonth")), KIT.DEFAULTS.weeksPerMonth);
assert.strictEqual(Number(valueOf("currentCount")), KIT.DEFAULTS.currentCount);
assert.strictEqual(Number(valueOf("currentAverage")), KIT.DEFAULTS.currentAverage);
assert.strictEqual(Number(valueOf("targetAverage")), KIT.DEFAULTS.targetAverage);
assert.strictEqual(Number(valueOf("assumedNewStars")), KIT.DEFAULTS.assumedNewStars);
assert.ok(html.indexOf('id="includeRecovery" type="checkbox" checked') !== -1);

var root = path.join(__dirname, "..");
var index = fs.readFileSync(path.join(root, "index.html"), "utf8");
var cards = index.split('class="card"').length - 1;
var items = index.split('"@type":"ListItem"').length - 1;
assert.strictEqual(cards, items);
assert.ok(cards >= 49);
assert.ok(index.indexOf("https://akiba-labs.github.io/dental-review-request-kit/") !== -1);
assert.ok(index.indexOf('"position":' + cards) !== -1);
assert.ok(index.indexOf("Search " + cards + " tools") !== -1);
assert.ok(index.indexOf(cards + " free, no-signup") !== -1);
assert.ok(index.indexOf("Dental clinics") !== -1);
var sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-review-request-kit/") !== -1);
var llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-review-request-kit/") !== -1);

console.log("ok: short SMS " + short.chars + " chars, " + KIT.fmtTrim(sample.reviewsPerMonth) + " reviews/month, " + KIT.fmtTrim(sample.months) + " months");
