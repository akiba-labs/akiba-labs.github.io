/* Offer rendering. Run: node first-ring/test_offers.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var offers = require("./offers.js");
var render = require("./render.js");

assert.strictEqual(offers.contactEmail, "");
assert.strictEqual(offers.audit.name, "Front-Desk Missed-Call Audit");
assert.strictEqual(offers.audit.priceUsd, 0);
assert.strictEqual(offers.audit.checkoutUrl, "");
assert.strictEqual(offers.voice.checkoutUrl, "");
assert.strictEqual(offers.reviews.checkoutUrl, "");
assert.strictEqual(offers.bundle.checkoutUrl, "");
assert.strictEqual(offers.refundText, "Refund terms are confirmed in writing before you pay.");
assert.deepStrictEqual(Object.keys(offers).sort(), ["audit", "bundle", "contactEmail", "refundText", "reviews", "voice"]);

assert.strictEqual(render.slot("audit", offers), "Audit opens soon");
assert.strictEqual(render.slot("voice", offers), "Voice opens soon");
assert.strictEqual(render.slot("reviews", offers), "Reviews opens soon");
assert.strictEqual(render.slot("bundle", offers), "Bundle opens soon");
assert.strictEqual(render.slot("contact", offers), "Email opens soon");
assert.strictEqual(render.slot("audit-price", offers), "");
assert.strictEqual(render.slot("audit-name", offers), "Front-Desk Missed-Call Audit");
assert.strictEqual(render.slot("refund", offers), "Refund terms are confirmed in writing before you pay.");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf('src="offers.js"') !== -1);
assert.ok(html.indexOf('src="render.js"') !== -1);
assert.strictEqual(html.indexOf("FIRST_RING_CONFIG"), -1);
assert.strictEqual(html.indexOf("mailto:"), -1);
assert.ok(!/href\s*=\s*["']\s*["']/i.test(html), "source has an empty href");
assert.strictEqual(html.indexOf("fetch("), -1);
assert.strictEqual(html.indexOf("XMLHttpRequest"), -1);
assert.strictEqual(html.indexOf("localStorage"), -1);
assert.strictEqual(html.indexOf("google-analytics"), -1);

var empty = render.render(html, offers);
assert.ok(empty.indexOf("Audit opens soon") !== -1);
assert.ok(empty.indexOf("Voice opens soon") !== -1);
assert.ok(empty.indexOf("Reviews opens soon") !== -1);
assert.ok(empty.indexOf("Bundle opens soon") !== -1);
assert.ok(empty.indexOf("Email opens soon") !== -1);
assert.strictEqual(empty.indexOf("mailto:"), -1);
assert.strictEqual(empty.indexOf("Book the audit"), -1);
assert.strictEqual(empty.indexOf("Continue to Voice checkout"), -1);
assert.ok(!/href\s*=\s*["']\s*["']/i.test(empty), "empty config rendered an empty href");
assert.ok(!/<a\b[^>]*href\s*=\s*["']\s*["']/i.test(empty));
assert.strictEqual(empty.indexOf("TODO"), -1);
assert.ok(empty.indexOf("Refund terms are confirmed in writing before you pay.") !== -1);

var filledOffers = {
  contactEmail: "office@example.com",
  audit: {
    name: "Front-Desk Missed-Call Audit",
    priceUsd: 149,
    checkoutUrl: "https://pay.example/audit"
  },
  voice: { checkoutUrl: "https://pay.example/voice" },
  reviews: { checkoutUrl: "https://pay.example/reviews" },
  bundle: { checkoutUrl: "https://pay.example/bundle" }
};
var filled = render.render(html, filledOffers);
assert.ok(filled.indexOf("Book the audit") !== -1);
assert.ok(filled.indexOf('href="https://pay.example/audit"') !== -1);
assert.ok(filled.indexOf('rel="noopener"') !== -1);
assert.ok(filled.indexOf("Continue to Voice checkout") !== -1);
assert.ok(filled.indexOf('href="https://pay.example/voice"') !== -1);
assert.ok(filled.indexOf("Continue to Reviews checkout") !== -1);
assert.ok(filled.indexOf('href="https://pay.example/reviews"') !== -1);
assert.ok(filled.indexOf("Continue to Bundle checkout") !== -1);
assert.ok(filled.indexOf('href="https://pay.example/bundle"') !== -1);
assert.ok(filled.indexOf("mailto:office@example.com") !== -1);
assert.ok(filled.indexOf("$149") !== -1);
assert.strictEqual(filled.indexOf("Audit opens soon"), -1);
assert.strictEqual(filled.indexOf("Voice opens soon"), -1);
assert.ok(!/href\s*=\s*["']\s*["']/i.test(filled), "filled config rendered an empty href");
assert.strictEqual(filled.indexOf("TODO"), -1);
assert.ok(filled.indexOf("Refund terms are confirmed in writing before you pay.") !== -1);

var again = render.render(filled, filledOffers);
assert.strictEqual(again.split("Book the audit").length, 2);
assert.strictEqual(again.split("mailto:office@example.com").length, 2);

assert.strictEqual(render.slot("audit", { audit: { checkoutUrl: "javascript:alert(1)" } }), "Audit opens soon");
assert.strictEqual(render.slot("contact", { contactEmail: "not-an-email" }), "Email opens soon");
assert.strictEqual(render.slot("voice", { voice: { checkoutUrl: "" } }), "Voice opens soon");
assert.strictEqual(render.slot("audit-price", { audit: { priceUsd: 0 } }), "");
assert.ok(render.slot("audit-name", { audit: { name: '<script>' } }).indexOf("<script>") === -1);
assert.strictEqual(render.slot("refund", { refundText: "Full refund within 7 days." }), "Full refund within 7 days.");
assert.ok(render.slot("refund", { refundText: "<b>nope</b>" }).indexOf("<b>") === -1);
assert.strictEqual(render.slot("refund", { refundText: "" }), "Refund terms are confirmed in writing before you pay.");

function headlineText(page) {
  var bits = [];
  var title = page.match(/<title>([\s\S]*?)<\/title>/i);
  if (title) bits.push(title[1]);
  var meta = /<meta[^>]+(?:property|name)="(?:og:title|twitter:title)"[^>]+content="([^"]*)"/gi;
  var m;
  while ((m = meta.exec(page))) bits.push(m[1]);
  var heads = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  while ((m = heads.exec(page))) bits.push(m[1].replace(/<[^>]+>/g, ""));
  return bits.join("\n");
}
var heads = headlineText(html);
["AI-powered", "revolutionary", "leverage"].forEach(function (word) {
  assert.strictEqual(html.toLowerCase().indexOf(word), -1, word);
  assert.strictEqual(heads.toLowerCase().indexOf(word), -1, word + " in a headline");
});
assert.ok(heads.indexOf("Stop losing new patients to voicemail") !== -1);
assert.ok(!/\bAI\b/.test(heads), "AI remains in a headline:\n" + heads);
assert.strictEqual(html.split("AI voice receptionist").length - 1, 1);
assert.ok(html.indexOf("$297") !== -1);
assert.ok(html.indexOf("$147") !== -1);
assert.ok(html.indexOf("$397") !== -1);
assert.ok(html.indexOf("Month-to-month after the first 30 days") !== -1);
assert.ok(html.indexOf("before any live call") !== -1);
assert.ok(html.indexOf("no patient details") !== -1);
assert.ok(html.indexOf("not a guarantee of revenue") !== -1);
assert.strictEqual(html.indexOf("TODO"), -1);
assert.ok(html.indexOf("id=\"audit\"") !== -1);
assert.ok(html.indexOf('href="../dental-holiday-call-planner/"') !== -1);
assert.ok(html.indexOf('href="../dental-web-lead-response/"') !== -1);
assert.ok(html.indexOf('href="../dental-noshow-waitlist-calc/"') !== -1);
assert.ok(html.indexOf('href="../dental-missed-call-cost/"') !== -1);
assert.ok(html.indexOf("opens soon") !== -1);

var next = '<p class="next-step"><strong>Next step.</strong> <a href="../first-ring/#audit">See the Front-Desk Missed-Call Audit</a>. It turns this kind of check into a one-page report on your after-hours and lunch calls, in 3 business days.</p>';
["dental-missed-call-cost", "dental-front-desk-cost", "ai-receptionist-scorecard", "ai-clinic-check", "review-reply"].forEach(function (dir) {
  var page = fs.readFileSync(path.join(__dirname, "..", dir, "index.html"), "utf8");
  assert.ok(page.indexOf(next) !== -1, dir + " missing the Next step block");
  assert.strictEqual(page.split("../first-ring/#audit").length - 1, 1, dir + " audit link count");
});

console.log("first-ring/test_offers.js: ok");
