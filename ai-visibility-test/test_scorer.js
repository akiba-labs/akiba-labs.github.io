/* Scorer checks for the AI visibility prompt test.
   Run: node ai-visibility-test/test_scorer.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var AIV = require("./scorer.js");

assert.strictEqual(AIV.ASSISTANTS.length, 4);
assert.deepStrictEqual(AIV.ASSISTANTS.map(function (a) { return a.id; }), ["chatgpt", "gemini", "perplexity", "claude"]);
assert.deepStrictEqual(AIV.FIXES.map(function (f) { return f.id; }), ["gbp", "reviews", "nap", "schema", "servicePages", "listings"]);
assert.ok(AIV.DISCLAIMER.indexOf("not a ranking") >= 0);
assert.ok(AIV.DISCLAIMER.indexOf("not a guarantee") >= 0);

var filled = AIV.prompts({
  clinicName: "Sunrise Dental",
  city: "Phoenix",
  neighborhood: "Arcadia",
  insurance: "Delta Dental"
});
assert.deepStrictEqual(filled.map(function (item) { return item.text; }), [
  "best dentist in Phoenix",
  "emergency dentist open Saturday in Phoenix",
  "dentist accepting new patients Phoenix",
  "invisalign in Phoenix",
  "Sunrise Dental reviews",
  "dentist near Arcadia that takes Delta Dental"
]);
assert.deepStrictEqual(filled.map(function (item) { return item.id; }), [
  "best", "emergency", "new-patients", "invisalign", "reviews", "insurance"
]);

var blanks = AIV.prompts(null);
assert.strictEqual(blanks[0].text, "best dentist in {city}");
assert.strictEqual(blanks[4].text, "{clinic} reviews");
assert.strictEqual(blanks[5].text, "dentist near {neighborhood} that takes {insurance}");
assert.strictEqual(AIV.prompts({}).length, 6);

/* Empty input does not throw and does not pretend to score. */
[null, undefined, {}, { clinicName: " " }, { clinicName: "A" }, { answers: "nope", variants: null }].forEach(function (input) {
  var empty = AIV.score(input);
  assert.ok(empty.error, "expected an error for " + JSON.stringify(input));
  assert.strictEqual(empty.mentionRate, null);
  assert.strictEqual(empty.shareOfVoice, null);
  assert.strictEqual(empty.pasted, 0);
  assert.strictEqual(empty.fixes.length, 3);
  assert.strictEqual(empty.fixes[0].id, "gbp");
  assert.ok(empty.summary.indexOf(empty.error) >= 0);
  assert.ok(empty.summary.indexOf("not a ranking") >= 0);
});

var noAnswers = AIV.score({
  clinicName: "Sunrise Dental",
  competitors: "Oak Street Dental",
  answersByAssistant: { chatgpt: ["", "   ", "\n"] }
});
assert.strictEqual(noAnswers.error, "");
assert.strictEqual(noAnswers.empty, true);
assert.strictEqual(noAnswers.pasted, 0);
assert.strictEqual(noAnswers.mentionRate, null);
assert.strictEqual(noAnswers.shareOfVoice, null);
assert.strictEqual(noAnswers.assistants.length, 1);
assert.strictEqual(noAnswers.assistants[0].pasted, 0);
assert.strictEqual(noAnswers.assistants[0].mentionRate, null);
assert.ok(noAnswers.summary.indexOf("No answers pasted yet") >= 0);
assert.ok(noAnswers.fixes[0].reason.indexOf("No answers pasted yet") >= 0);

/* Variant, case, and a name that is not the domain. */
var variant = AIV.score({
  clinicName: "Sunrise Dental",
  variants: "Sunrise Dentistry, SR Dental",
  domain: "sunrisedental.example",
  competitors: ["Oak Street Dental", "Mesa Ridge Dental"],
  answers: [{ assistant: "ChatGPT", promptId: "best", text: "Patients like sr dental for cleanings." }]
});
assert.strictEqual(variant.answers[0].mentioned, true);
assert.strictEqual(variant.answers[0].matchedOn, "variant");
assert.strictEqual(variant.answers[0].matchedText, "SR Dental");
assert.strictEqual(variant.answers[0].citesDomain, false);
assert.strictEqual(variant.mentionRate, 1);
assert.strictEqual(variant.answers[0].position, 1);
assert.strictEqual(variant.answers[0].positionMethod, "mention-order");

var upper = AIV.score({
  clinicName: "Sunrise Dental",
  domain: "sunrisedental.example",
  answers: [{ assistant: "gemini", promptId: "reviews", text: "SUNRISE DENTAL has a front desk on Main Street." }]
});
assert.strictEqual(upper.answers[0].mentioned, true);
assert.strictEqual(upper.answers[0].matchedOn, "name");
assert.strictEqual(upper.answers[0].citesDomain, false);

/* Domain citation, including www and https, and a longer host that only contains the name. */
var cited = AIV.score({
  clinicName: "Sunrise Dental",
  domain: "https://www.sunrisedental.example/invisalign",
  answers: [{ assistant: "perplexity", promptId: "invisalign", text: "See https://www.SunriseDental.example/invisalign for details." }]
});
assert.strictEqual(cited.domain, "sunrisedental.example");
assert.strictEqual(cited.answers[0].mentioned, true);
assert.strictEqual(cited.answers[0].matchedOn, "domain");
assert.strictEqual(cited.answers[0].citesDomain, true);

var notDomain = AIV.score({
  clinicName: "Sunrise Dental",
  domain: "sunrisedental.example",
  answers: [{ assistant: "claude", promptId: "best", text: "See notsunrisedental.example for a different office." }]
});
assert.strictEqual(notDomain.answers[0].mentioned, false);
assert.strictEqual(notDomain.answers[0].citesDomain, false);
assert.strictEqual(notDomain.mentionRate, 0);
assert.strictEqual(notDomain.shareOfVoice, null);

/* Competitor counts are distinct per answer. The clinic's own name is not a competitor hit. */
var competitors = AIV.score({
  clinicName: "Sunrise Dental",
  competitors: "Oak Street Dental, Mesa Ridge Dental",
  answers: [{
    assistant: "chatgpt",
    promptId: "best",
    text: "Oak Street Dental and Oak Street Dental again, plus Mesa Ridge Dental. Sunrise Dental is the third name."
  }]
});
assert.deepStrictEqual(competitors.answers[0].competitors, ["Oak Street Dental", "Mesa Ridge Dental"]);
assert.strictEqual(competitors.answers[0].competitorCount, 2);
assert.strictEqual(competitors.answers[0].position, 3);
assert.strictEqual(competitors.answers[0].positionMethod, "mention-order");
assert.strictEqual(competitors.competitorCounts["Oak Street Dental"], 1);
assert.strictEqual(competitors.clinicHits, 1);
assert.strictEqual(competitors.competitorHits, 2);
assert.strictEqual(competitors.shareOfVoice, 1 / 3);

/* Numbered rank uses the number the assistant wrote, not a recount that skips unknown names. */
var listed = AIV.score({
  clinicName: "Sunrise Dental",
  variants: ["SR Dental"],
  competitors: "Oak Street Dental\nMesa Ridge Dental",
  answers: [{
    assistant: "ChatGPT",
    promptId: "best",
    text: "1. Bright Smile Studio\n2. Oak Street Dental\n3. Sunrise Dental is open Saturday 9am-1pm."
  }]
});
assert.strictEqual(listed.answers[0].position, 3);
assert.strictEqual(listed.answers[0].listNumber, 3);
assert.strictEqual(listed.answers[0].positionMethod, "numbered-list");
assert.deepStrictEqual(listed.answers[0].competitors, ["Oak Street Dental"]);

/* Unknown businesses do not change mention order when there is no numbered list. */
var prose = AIV.score({
  clinicName: "Sunrise Dental",
  competitors: ["Oak Street Dental"],
  answers: [{ assistant: "gemini", promptId: "best", text: "Bright Smile Studio is popular. Sunrise Dental is the one on Main." }]
});
assert.strictEqual(prose.answers[0].position, 1);
assert.strictEqual(prose.answers[0].positionMethod, "mention-order");
assert.strictEqual(prose.answers[0].competitorCount, 0);

/* Share of voice: clinic once per answer, each competitor once per answer. */
var sov = AIV.score({
  clinicName: "Sunrise Dental",
  domain: "sunrisedental.example",
  competitors: ["Oak Street Dental", "Mesa Ridge Dental"],
  hours: "Mon-Fri 8:00am-5:00pm, Saturday closed, Sunday closed",
  phone: "(480) 555-0142",
  answersByAssistant: {
    chatgpt: [
      "Sunrise Dental and Oak Street Dental both come up.",
      "Oak Street Dental and Mesa Ridge Dental only."
    ],
    gemini: [
      "No local names in this paste."
    ]
  }
});
assert.strictEqual(sov.pasted, 3);
assert.strictEqual(sov.mentioned, 1);
assert.strictEqual(sov.mentionRate, 1 / 3);
assert.strictEqual(sov.clinicHits, 1);
assert.strictEqual(sov.competitorHits, 3);
assert.strictEqual(sov.shareOfVoice, 1 / 4);
assert.strictEqual(sov.competitorCounts["Oak Street Dental"], 2);
assert.strictEqual(sov.competitorCounts["Mesa Ridge Dental"], 1);
assert.strictEqual(sov.assistants[0].id, "chatgpt");
assert.strictEqual(sov.assistants[0].mentioned, 1);
assert.strictEqual(sov.assistants[0].pasted, 2);
assert.strictEqual(sov.assistants[0].mentionRate, 0.5);
assert.strictEqual(sov.assistants[0].shareOfVoice, 1 / 4);
assert.strictEqual(sov.assistants[1].name, "Gemini");
assert.strictEqual(sov.assistants[1].mentionRate, 0);
assert.strictEqual(sov.assistants[1].shareOfVoice, null);
assert.ok(sov.summary.indexOf("Share of voice: 1 / (1 + 3) = 25%") >= 0);
assert.ok(sov.summary.indexOf("ChatGPT: 1/2 (50%)") >= 0);
assert.ok(sov.summary.indexOf("Gemini: 0/1 (0%)") >= 0);

/* No competitor names: mention rate still works, share of voice stays blank. */
var noComps = AIV.score({
  clinicName: "Sunrise Dental",
  answers: [
    { assistant: "claude", promptId: "best", text: "Sunrise Dental is on Main." },
    { assistant: "claude", promptId: "emergency", text: "I have no clinic to suggest." }
  ]
});
assert.strictEqual(noComps.mentionRate, 0.5);
assert.strictEqual(noComps.shareOfVoice, null);
assert.ok(noComps.summary.indexOf("no competitor names were entered") >= 0);

/* Fourth competitor is ignored. A hit on only that name does not count. */
var extra = AIV.score({
  clinicName: "Sunrise Dental",
  competitors: "Oak Street Dental, Mesa Ridge Dental, Cactus Dental, Fourth Dental",
  answers: [{ assistant: "chatgpt", promptId: "best", text: "Fourth Dental is the only name here. Sunrise Dental too." }]
});
assert.deepStrictEqual(extra.competitors, ["Oak Street Dental", "Mesa Ridge Dental", "Cactus Dental"]);
assert.strictEqual(extra.competitorsTruncated, true);
assert.strictEqual(extra.answers[0].competitorCount, 0);
assert.strictEqual(extra.shareOfVoice, 1);
assert.ok(extra.summary.indexOf("Only the first 3 competitor names") >= 0);

/* Wrong hours on the clinic, not on a competitor. Wrong phone only in the clinic window. */
var hours = AIV.score({
  clinicName: "Sunrise Dental",
  variants: "SR Dental",
  domain: "sunrisedental.example",
  competitors: "Oak Street Dental",
  hours: "Mon-Fri 8:00am-5:00pm, Saturday closed, Sunday closed",
  phone: "(480) 555-0142",
  answers: [
    { assistant: "chatgpt", promptId: "emergency", text: "1. Oak Street Dental is open Saturday 9am-1pm.\n2. Sunrise Dental is closed Saturday. Call (480) 555-0142." },
    { assistant: "gemini", promptId: "best", text: "Sunrise Dental is open Saturday 9am-1pm. Call (480) 555-0199." },
    { assistant: "perplexity", promptId: "reviews", text: "Sunrise Dental opens Monday at 9:00am-5:00pm. https://sunrisedental.example" },
    { assistant: "claude", promptId: "new-patients", text: "SR Dental is open Monday to Friday, 8:00am-5:00pm, and closed Saturday." }
  ]
});
assert.strictEqual(hours.answers[0].wrongHours, false);
assert.strictEqual(hours.answers[0].wrongPhone, false);
assert.strictEqual(hours.answers[0].position, 2);
assert.strictEqual(hours.answers[1].wrongHours, true);
assert.strictEqual(hours.answers[1].wrongPhone, true);
assert.ok(hours.answers[1].hoursNotes[0].indexOf("Saturday") >= 0);
assert.strictEqual(hours.answers[2].wrongHours, true);
assert.strictEqual(hours.answers[2].citesDomain, true);
assert.ok(hours.answers[2].hoursNotes[0].indexOf("Monday") >= 0);
assert.strictEqual(hours.answers[3].wrongHours, false);
assert.strictEqual(hours.answers[3].matchedOn, "variant");
assert.strictEqual(hours.wrongHoursCount, 2);
assert.strictEqual(hours.wrongPhoneCount, 1);
assert.strictEqual(hours.fixes[0].id, "gbp");
assert.strictEqual(hours.fixes[1].id, "nap");
assert.ok(hours.fixes[0].reason.indexOf("hours that do not match") >= 0);
assert.ok(hours.fixes[1].reason.indexOf("phone number that does not match") >= 0);

/* A phone with no clinic mention is not attributed. Blank hours do not flag. */
var unattributed = AIV.score({
  clinicName: "Sunrise Dental",
  phone: "480-555-0142",
  answers: [{ assistant: "chatgpt", promptId: "best", text: "Try Oak Street Dental at (480) 555-0199." }]
});
assert.strictEqual(unattributed.answers[0].mentioned, false);
assert.strictEqual(unattributed.answers[0].wrongPhone, false);
assert.strictEqual(unattributed.wrongPhoneCount, 0);

var noHoursEntered = AIV.score({
  clinicName: "Sunrise Dental",
  answers: [{ assistant: "chatgpt", promptId: "best", text: "Sunrise Dental is open Saturday 9am-1pm." }]
});
assert.strictEqual(noHoursEntered.answers[0].wrongHours, false);

/* Low mention rate fills the first three low-visibility fixes and stops there. */
var quiet = AIV.score({
  clinicName: "Sunrise Dental",
  competitors: "Oak Street Dental",
  answers: [
    { assistant: "chatgpt", promptId: "best", text: "Oak Street Dental is the name that came up." },
    { assistant: "chatgpt", promptId: "emergency", text: "Still Oak Street Dental." }
  ]
});
assert.strictEqual(quiet.mentionRate, 0);
assert.strictEqual(quiet.shareOfVoice, 0);
assert.deepStrictEqual(quiet.fixes.map(function (fix) { return fix.id; }), ["gbp", "reviews", "servicePages"]);
assert.ok(quiet.fixes[0].reason.indexOf("fewer than half") >= 0);

/* Named often, domain missing: schema and service pages, then the next checklist item. */
var noSite = AIV.score({
  clinicName: "Sunrise Dental",
  domain: "sunrisedental.example",
  competitors: "Oak Street Dental",
  answers: [
    { assistant: "claude", promptId: "best", text: "Sunrise Dental is the first name." },
    { assistant: "claude", promptId: "reviews", text: "Sunrise Dental again, with no link." }
  ]
});
assert.strictEqual(noSite.mentionRate, 1);
assert.strictEqual(noSite.domainCitationRate, 0);
assert.strictEqual(noSite.shareOfVoice, 1);
assert.deepStrictEqual(noSite.fixes.map(function (fix) { return fix.id; }), ["schema", "servicePages", "gbp"]);
assert.ok(noSite.fixes[0].reason.indexOf("cited less often") >= 0);

/* A clean sample still returns three checklist items, labeled as upkeep. */
var clean = AIV.score({
  clinicName: "Sunrise Dental",
  domain: "sunrisedental.example",
  competitors: "Oak Street Dental",
  hours: "Saturday closed",
  phone: "(480) 555-0142",
  answers: [{
    assistant: "perplexity",
    promptId: "best",
    text: "Sunrise Dental, https://sunrisedental.example, is closed Saturday. Call (480) 555-0142."
  }]
});
assert.strictEqual(clean.answers[0].wrongHours, false);
assert.strictEqual(clean.answers[0].wrongPhone, false);
assert.strictEqual(clean.answers[0].citesDomain, true);
assert.strictEqual(clean.shareOfVoice, 1);
assert.deepStrictEqual(clean.fixes.map(function (fix) { return fix.id; }), ["gbp", "reviews", "nap"]);
assert.ok(clean.fixes[0].reason.indexOf("Nothing in this sample") >= 0);

/* The next line of hours belongs to the clinic when it is not a new numbered business. */
var follow = AIV.score({
  clinicName: "Sunrise Dental",
  hours: "Saturday closed",
  answers: [{
    assistant: "chatgpt",
    promptId: "emergency",
    text: "Sunrise Dental is the office I would call.\nThey are open Saturday 9am-1pm."
  }]
});
assert.strictEqual(follow.answers[0].wrongHours, true);

/* User text is kept as text. The summary does not wrap it in HTML. */
var xss = AIV.score({
  clinicName: "<script>alert(1)</script>",
  variants: "<img src=x onerror=alert(1)>",
  answers: [{
    assistant: "chatgpt",
    promptId: "best",
    text: "People mention <img src=x onerror=alert(1)> here."
  }]
});
assert.strictEqual(xss.answers[0].mentioned, true);
assert.strictEqual(xss.answers[0].matchedOn, "variant");
assert.ok(xss.summary.indexOf("<script>alert(1)</script>") >= 0);
assert.ok(xss.summary.indexOf("<img src=x onerror=alert(1)>") >= 0);
assert.strictEqual(xss.summary.indexOf("<b>"), -1);
assert.strictEqual(xss.summary.indexOf("<a "), -1);

var monday = AIV.parseSchedule("Mon-Fri 8:00am-5:00pm, Saturday closed, Sunday closed");
assert.strictEqual(monday.mon.closed, false);
assert.strictEqual(monday.mon.start, 8 * 60);
assert.strictEqual(monday.mon.end, 17 * 60);
assert.strictEqual(monday.fri.start, 8 * 60);
assert.strictEqual(monday.sat.closed, true);
assert.strictEqual(monday.sun.closed, true);
assert.strictEqual(monday.sat.start, null);
assert.strictEqual(AIV.formatPct(2 / 3), "66.7%");
assert.strictEqual(AIV.formatPct(1), "100%");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf("https://akiba-labs.github.io/ai-visibility-test/") >= 0);
assert.ok(html.indexOf("textContent") >= 0);
assert.strictEqual(html.indexOf("innerHTML"), -1);
assert.strictEqual(html.indexOf("insertAdjacentHTML"), -1);
assert.strictEqual(html.indexOf("document.write"), -1);
assert.strictEqual(html.indexOf("eval("), -1);
assert.strictEqual(html.indexOf("fetch("), -1);
assert.strictEqual(html.indexOf("XMLHttpRequest"), -1);
assert.strictEqual(html.indexOf("localStorage"), -1);
assert.strictEqual(html.indexOf("sessionStorage"), -1);
assert.strictEqual(html.indexOf("document.cookie"), -1);
assert.strictEqual(html.indexOf("google-analytics"), -1);
assert.strictEqual(html.indexOf("googletagmanager"), -1);
assert.ok(html.indexOf("../first-ring/#audit") >= 0);
assert.ok(html.indexOf("not a ranking") >= 0);
assert.ok(html.indexOf("not a guarantee") >= 0);
assert.ok(html.indexOf("not legal") >= 0);
assert.ok(html.indexOf("fresh chat") >= 0);
assert.ok(html.indexOf("best dentist in {city}") >= 0);
assert.ok(html.indexOf("emergency dentist open Saturday in {city}") >= 0);
assert.ok(html.indexOf("dentist accepting new patients {city}") >= 0);
assert.ok(html.indexOf("invisalign in {city}") >= 0);
assert.ok(html.indexOf("{clinic} reviews") >= 0);
assert.ok(html.indexOf("dentist near {neighborhood} that takes {insurance}") >= 0);
assert.ok(html.indexOf("FAQPage") >= 0);
assert.ok(html.indexOf('src="scorer.js"') >= 0);
var srcs = [];
var srcRe = /<script\b[^>]*\ssrc="([^"]+)"[^>]*>/g;
var srcMatch;
while ((srcMatch = srcRe.exec(html))) srcs.push(srcMatch[1]);
assert.deepStrictEqual(srcs, ["scorer.js"]);

var root = path.join(__dirname, "..");
var index = fs.readFileSync(path.join(root, "index.html"), "utf8");
var cardCount = index.split('class="card"').length - 1;
var itemCount = index.split('"@type":"ListItem"').length - 1;
assert.strictEqual(cardCount, itemCount);
assert.ok(index.indexOf("Search " + cardCount + " tools") >= 0);
assert.ok(index.indexOf(cardCount + " free, no-signup") >= 0);
assert.ok(index.indexOf("https://akiba-labs.github.io/ai-visibility-test/") >= 0);
assert.ok(index.indexOf('"position":' + cardCount) >= 0);
assert.ok(index.indexOf("all 47 prefectures") >= 0);
var dentalSection = index.split("<h2>Dental clinics</h2>")[1].split("<footer>")[0];
assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/ai-visibility-test/") >= 0);
assert.ok(dentalSection.indexOf("https://akiba-labs.github.io/dental-missed-call-cost/") >= 0);

var sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
assert.ok(sitemap.indexOf("https://akiba-labs.github.io/ai-visibility-test/") >= 0);
var llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
assert.ok(llms.indexOf("https://akiba-labs.github.io/ai-visibility-test/") >= 0);
assert.ok(llms.indexOf("## Dental clinics") >= 0);

var clinicCheck = fs.readFileSync(path.join(root, "ai-clinic-check/index.html"), "utf8");
assert.ok(clinicCheck.indexOf("ai-visibility-test/") >= 0);
var firstRing = fs.readFileSync(path.join(root, "first-ring/index.html"), "utf8");
assert.ok(firstRing.indexOf("ai-visibility-test/") >= 0);

console.log("ok: mention " + sov.mentioned + "/" + sov.pasted + ", share of voice " + AIV.formatPct(sov.shareOfVoice));
