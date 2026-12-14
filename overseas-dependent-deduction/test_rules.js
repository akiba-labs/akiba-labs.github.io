/* Eligibility checks for the overseas dependent deduction. Run: node overseas-dependent-deduction/test_rules.js */
var assert = require("assert");
var ODD = require("./rules.js");

assert.strictEqual(ODD.REMITTANCE_YEN, 380000);

function row(over) {
  var base = {
    age: 25,
    relationship: "child",
    abroad: true,
    student: false,
    disabled: false,
    remittance: 10000
  };
  Object.keys(over).forEach(function (k) { base[k] = over[k]; });
  return ODD.check(base);
}

/* Under 16 is outside the dependent deduction. */
var under = row({ age: 15, remittance: 500000 });
assert.strictEqual(under.status, "NOT ELIGIBLE");
assert.ok(under.reason.indexOf("16") >= 0);

/* 16 and 29 qualify on the general band when a remittance exists. */
[16, 29].forEach(function (age) {
  var ok = row({ age: age, remittance: 1 });
  assert.strictEqual(ok.status, "LIKELY ELIGIBLE", "age " + age);
  assert.ok(ok.documents.length >= 2, "age " + age + " needs documents");
  assert.ok(ok.documents.some(function (d) { return d.indexOf("親族関係書類") === 0; }));
  assert.ok(ok.documents.some(function (d) { return d.indexOf("送金関係書類") === 0; }));
});

/* Zero remittance fails even in the general band. */
assert.strictEqual(row({ age: 16, remittance: 0 }).status, "NOT ELIGIBLE");
assert.strictEqual(row({ age: 72, relationship: "parent", remittance: 0 }).status, "NOT ELIGIBLE");

/* 70+ with a real remittance can qualify. The cohabiting elderly amount is not the one. */
var senior = row({ age: 70, relationship: "parent", remittance: 120000 });
assert.strictEqual(senior.status, "LIKELY ELIGIBLE");
assert.ok(senior.reason.indexOf("480,000") >= 0);
assert.ok(senior.reason.indexOf("580,000") >= 0);

/* 30–69: under 380,000 yen, and neither study nor disability, is out. */
var justUnder = row({ age: 30, relationship: "sibling", remittance: 379999 });
assert.strictEqual(justUnder.status, "NOT ELIGIBLE");
var justUnder69 = row({ age: 69, relationship: "sibling", remittance: 379999 });
assert.strictEqual(justUnder69.status, "NOT ELIGIBLE");

/* Exactly 380,000 yen is the money path. */
var atLine = row({ age: 30, relationship: "sibling", remittance: 380000 });
assert.strictEqual(atLine.status, "LIKELY ELIGIBLE");
assert.ok(atLine.documents.some(function (d) { return d.indexOf("38万円送金書類") === 0; }));
assert.ok(!atLine.documents.some(function (d) { return d.indexOf("留学ビザ等書類") === 0; }));

var atLine69 = row({ age: 69, relationship: "parent", remittance: 380000 });
assert.strictEqual(atLine69.status, "LIKELY ELIGIBLE");

/* Study or disability in the 30–69 band does not need 380,000 yen, but does need a remittance. */
var student = row({ age: 45, relationship: "child", student: true, remittance: 10000 });
assert.strictEqual(student.status, "LIKELY ELIGIBLE");
assert.ok(student.documents.some(function (d) { return d.indexOf("留学ビザ等書類") === 0; }));
assert.ok(student.documents.some(function (d) { return d.indexOf("送金関係書類") === 0; }));

assert.strictEqual(row({ age: 45, student: true, remittance: 0 }).status, "NOT ELIGIBLE");

var disabled = row({ age: 45, relationship: "sibling", disabled: true, remittance: 1 });
assert.strictEqual(disabled.status, "LIKELY ELIGIBLE");
assert.ok(!disabled.documents.some(function (d) { return d.indexOf("留学ビザ等書類") === 0; }));
assert.strictEqual(row({ age: 45, disabled: true, remittance: 0 }).status, "NOT ELIGIBLE");

/* Neither path: zero is not eligible. */
assert.strictEqual(row({ age: 40, remittance: 0 }).status, "NOT ELIGIBLE");

/* Not a relative, a spouse, and a relative who lives in Japan. */
assert.strictEqual(row({ relationship: "not-relative", age: 20 }).status, "NOT ELIGIBLE");
assert.strictEqual(row({ relationship: "spouse", age: 40, remittance: 0 }).status, "CHECK DOCUMENTS");
assert.strictEqual(row({ abroad: false, age: 22 }).status, "CHECK DOCUMENTS");
assert.strictEqual(row({ abroad: false, age: 10, remittance: 0 }).status, "NOT ELIGIBLE");

/* A distant "other relative" who otherwise fits is CHECK DOCUMENTS, not a clear yes. */
var otherOk = row({ relationship: "other", age: 20, remittance: 5000 });
assert.strictEqual(otherOk.status, "CHECK DOCUMENTS");
var otherFail = row({ relationship: "other", age: 40, remittance: 1000 });
assert.strictEqual(otherFail.status, "NOT ELIGIBLE");

/* Blank or nonsense input does not invent a yes. */
assert.strictEqual(ODD.check({}).status, "CHECK DOCUMENTS");
assert.strictEqual(row({ age: 29.5 }).status, "CHECK DOCUMENTS");
assert.strictEqual(row({ remittance: -1 }).status, "CHECK DOCUMENTS");

/* Claim tags the page is built to show. */
var tags = {};
ODD.CLAIMS.forEach(function (c) {
  assert.ok(c.tag === "TRUE" || c.tag === "PARTLY" || c.tag === "FALSE", c.title);
  assert.ok(c.title && c.why);
  tags[c.tag] = (tags[c.tag] || 0) + 1;
});
assert.ok(tags.FALSE >= 1 && tags.TRUE >= 1 && tags.PARTLY >= 1);
assert.ok(ODD.CLAIMS.some(function (c) {
  return c.tag === "FALSE" && /resident tax/i.test(c.title);
}));
assert.ok(ODD.CLAIMS.some(function (c) {
  return c.tag === "TRUE" && /70/.test(c.title);
}));
assert.ok(ODD.CLAIMS.some(function (c) {
  return c.tag === "FALSE" && /any relative/i.test(c.title);
}));

console.log("overseas-dependent-deduction tests ok");
