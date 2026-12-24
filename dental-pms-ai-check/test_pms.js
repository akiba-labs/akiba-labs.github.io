/* Schema and hub checks for the dental PMS AI-integration checker.
   Run: node dental-pms-ai-check/test_pms.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var url = require("url");
var PMSCHECK = require("./pms.js");

var AREAS = [
  "Appointment scheduling",
  "Patient lookup",
  "Insurance / eligibility",
  "Clinical / call notes"
];
var STATUSES = ["documented", "partial", "verify"];
var ROUTE_KINDS = ["public-api", "partner-program", "authorized-partner", "limited"];
var OFFICIAL_HOSTS = {
  "www.opendental.com": true,
  "opendental.com": true,
  "ddp.dentrix.com": true,
  "www.henryscheinone.com": true,
  "henryscheinone.com": true,
  "www.dentrixascend.com": true,
  "dentrixascend.com": true,
  "papidocs.hs1api.com": true,
  "pattersonsupport.custhelp.com": true,
  "www.pattersondental.com": true,
  "pattersondental.com": true,
  "curvedental.zendesk.com": true,
  "www.curvedental.com": true,
  "curvedental.com": true,
  "developer.planetdds.com": true,
  "www.planetdds.com": true,
  "planetdds.com": true
};

assert.strictEqual(PMSCHECK.LAST_CHECKED, "2026-12-18");
assert.ok(PMSCHECK.PMS.length >= 4, "need at least 4 PMSs");
assert.ok(PMSCHECK.PMS.length >= 6, "expected the six named PMSs");

var ids = {};
PMSCHECK.PMS.forEach(function (p) {
  assert.strictEqual(typeof p.id, "string");
  assert.ok(/^[a-z0-9-]+$/.test(p.id), p.id);
  assert.ok(!ids[p.id], "duplicate " + p.id);
  ids[p.id] = true;
  assert.ok(p.name && p.vendor, p.id);
  assert.ok(ROUTE_KINDS.indexOf(p.routeKind) !== -1, p.id + " route");
  assert.ok(p.routeLabel && p.routeSummary.length > 80, p.id);
  assert.ok(Array.isArray(p.hosts) && p.hosts.length >= 1, p.id + " hosts");
  p.hosts.forEach(function (h) {
    assert.ok(OFFICIAL_HOSTS[h], p.id + " unknown host " + h);
  });

  assert.strictEqual(p.capabilities.length, 4, p.id + " capability count");
  p.capabilities.forEach(function (c, i) {
    assert.strictEqual(c.area, AREAS[i], p.id + " " + c.area);
    assert.ok(STATUSES.indexOf(c.status) !== -1, p.id + " " + c.status);
    assert.ok(c.text && c.text.length > 40, p.id + " " + c.area);
    if (c.status === "verify") {
      assert.ok(c.text.indexOf("not ") !== -1 || c.text.toLowerCase().indexOf("verify") !== -1 || c.text.indexOf("does not") !== -1, p.id + " verify text");
    }
  });

  assert.ok(p.compare.schedule && p.compare.patient && p.compare.insurance && p.compare.notes && p.compare.off, p.id + " compare");
  assert.ok(p.questions.length >= 5 && p.questions.length <= 7, p.id + " questions " + p.questions.length);
  p.questions.forEach(function (q) {
    assert.strictEqual(typeof q, "string");
    assert.ok(q.length > 20, q);
  });

  assert.ok(p.sources.length >= 1, p.id + " sources");
  var httpsCount = 0;
  p.sources.forEach(function (s) {
    assert.ok(s.label && s.url, p.id);
    assert.ok(s.url.indexOf("https://") === 0, s.url);
    var host = url.parse(s.url).hostname;
    assert.ok(OFFICIAL_HOSTS[host], s.url + " is not an official host");
    assert.ok(p.hosts.indexOf(host) !== -1, p.id + " source host not declared " + host);
    assert.strictEqual(s.url.indexOf("vercel.app"), -1);
    httpsCount++;
  });
  assert.ok(httpsCount >= 1, p.id);

  var text = PMSCHECK.checklistText(p);
  assert.ok(text.indexOf(p.name) !== -1);
  assert.ok(text.indexOf("Last checked: 2026-12-18") !== -1);
  assert.ok(text.indexOf(p.sources[0].url) !== -1);
  p.questions.forEach(function (q, i) {
    assert.ok(text.indexOf((i + 1) + ". " + q) !== -1, p.id + " missing question " + (i + 1));
  });
});

["open-dental", "dentrix", "dentrix-ascend", "eaglesoft", "curve", "denticon"].forEach(function (id) {
  assert.ok(PMSCHECK.byId(id), id);
});
assert.strictEqual(PMSCHECK.byId("missing"), null);

/* Documented claims stay tied to a primary page we actually use. */
assert.strictEqual(PMSCHECK.byId("open-dental").capabilities[0].status, "documented");
assert.strictEqual(PMSCHECK.byId("denticon").capabilities[0].status, "documented");
assert.strictEqual(PMSCHECK.byId("dentrix-ascend").capabilities[1].status, "documented");
assert.strictEqual(PMSCHECK.byId("curve").capabilities[0].status, "verify");
assert.strictEqual(PMSCHECK.byId("eaglesoft").capabilities[1].status, "verify");
assert.ok(PMSCHECK.byId("dentrix").routeSummary.indexOf("$5,000") !== -1);
assert.ok(PMSCHECK.byId("dentrix-ascend").routeSummary.indexOf("$47") !== -1);
assert.ok(PMSCHECK.byId("open-dental").routeSummary.indexOf("Read All") !== -1);

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf("https://akiba-labs.github.io/dental-pms-ai-check/") !== -1);
assert.ok(html.indexOf("Dental PMS AI-Integration Checker") !== -1);
assert.ok(html.indexOf("Will this AI tool work with my practice software?") !== -1);
assert.ok(html.indexOf("Last checked: 2026-12-18") !== -1);
assert.ok(html.indexOf("FAQPage") !== -1);
assert.ok(html.indexOf("Will an AI receptionist book into my dental practice software?") !== -1);
assert.ok(html.indexOf("Is anything stored?") !== -1);
assert.ok(html.indexOf("Educational disclaimer") !== -1);
assert.ok(html.indexOf("Confirm the live integration") !== -1);
assert.ok(html.indexOf('href="/ai-receptionist-scorecard/"') !== -1);
assert.ok(html.indexOf('href="/dental-front-desk-cost/"') !== -1);
assert.ok(html.indexOf('href="/dental-missed-call-cost/"') !== -1);
assert.ok(html.indexOf('href="/first-ring/"') !== -1);
assert.ok(html.indexOf('id="copy"') !== -1);
assert.ok(html.indexOf("Copy checklist") !== -1);
assert.strictEqual(html.indexOf("vercel.app"), -1);
assert.strictEqual(html.indexOf("google-analytics"), -1);
assert.strictEqual(html.indexOf("googletagmanager"), -1);
assert.strictEqual(html.indexOf("fetch("), -1);
assert.strictEqual(html.indexOf("XMLHttpRequest"), -1);
assert.strictEqual(html.indexOf("localStorage"), -1);
assert.strictEqual(html.indexOf("NFF6i0KrXrxDkZHt"), -1);
var srcs = [];
var srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
var srcMatch;
while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
assert.deepStrictEqual(srcs, ["pms.js"]);

var ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(ld, "FAQ JSON-LD");
var faq = JSON.parse(ld[1]);
assert.strictEqual(faq["@type"], "FAQPage");
assert.strictEqual(faq.mainEntity.length, 4);
assert.strictEqual(faq.mainEntity[3].name, "Is anything stored?");
assert.ok(faq.mainEntity[3].acceptedAnswer.text.indexOf("browser") !== -1);
assert.ok(html.indexOf('property="og:title"') !== -1);
assert.ok(html.indexOf('property="og:image"') !== -1);
assert.ok(html.indexOf("og.png") !== -1);
assert.ok(fs.existsSync(path.join(__dirname, "og.png")));

var root = path.join(__dirname, "..");
var index = fs.readFileSync(path.join(root, "index.html"), "utf8");
var cards = index.split('class="card"').length - 1;
var items = index.split('"@type":"ListItem"').length - 1;
assert.strictEqual(cards, items);
assert.strictEqual(cards, 56);
assert.ok(index.indexOf("https://akiba-labs.github.io/dental-pms-ai-check/") !== -1);
assert.ok(index.indexOf('"position":52') !== -1);
assert.ok(index.indexOf("Search 56 tools") !== -1);
assert.ok(index.indexOf("56 free, no-signup") !== -1);
var dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-pms-ai-check/") !== -1);
assert.ok(dentalSection.indexOf("Dental PMS AI-Integration Checker") !== -1);

var sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://akiba-labs.github.io/dental-pms-ai-check/") !== -1);
var llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
assert.ok(llms.indexOf("https://akiba-labs.github.io/dental-pms-ai-check/") !== -1);
assert.ok(llms.indexOf("## Dental clinics") !== -1);
var dentalLlms = llms.split("## Dental clinics")[1].split("## Services")[0];
assert.ok(dentalLlms.indexOf("https://akiba-labs.github.io/dental-pms-ai-check/") !== -1);

console.log("ok: " + PMSCHECK.PMS.length + " PMSs, " + cards + " hub tools");
