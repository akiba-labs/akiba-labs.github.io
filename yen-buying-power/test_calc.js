/* Math checks for yen buying power. Run: node yen-buying-power/test_calc.js */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var YBP = require("./calc.js");
var D = YBP.DATA;

function item(id) {
  var found = D.items.filter(function (it) { return it.id === id; })[0];
  assert.ok(found, "missing item " + id);
  return found;
}

assert.ok(D.items.length >= 8, "need at least 8 everyday items, got " + D.items.length);

/* Locked to the official file, so a typo in data.js fails here. */
assert.deepStrictEqual([item("rice-b").index2015, item("rice-b").indexLatest], [85.1, 206.9]);
assert.deepStrictEqual([item("eggs").index2015, item("eggs").indexLatest], [99.4, 139.7]);
assert.deepStrictEqual([item("rent").index2015, item("rent").indexLatest], [100.9, 100.7]);
assert.deepStrictEqual([item("milk").code, item("milk").index2015], ["1303", 96.6]);
assert.strictEqual(D.overall.allItems.indexLatest, 111.9);
assert.strictEqual(D.overall.lessFresh.index2015, 98.5);
assert.strictEqual(D.wages.nominal.index2015, 99.1);
assert.strictEqual(D.wages.nominal.indexLatest, 111.7);
assert.strictEqual(D.wages.real.index2015, 101.3);
assert.strictEqual(D.wages.real.indexLatest, 98.0);

/* 1. Rice B, ¥10,000: Y = 10000 × 85.1 / 206.9 */
var riceB = YBP.yenBuysNow(10000, 85.1, 206.9);
assert.ok(Math.abs(riceB - (10000 * 85.1 / 206.9)) < 1e-9);
assert.strictEqual(YBP.roundYen(riceB), 4113);
assert.strictEqual(YBP.round1(YBP.pctChange(85.1, 206.9)), 143.1);
assert.strictEqual(YBP.round1(85.1 / 206.9 * 100), 41.1);

/* 2. Eggs, ¥10,000 */
var eggs = YBP.yenBuysNow(10000, 99.4, 139.7);
assert.strictEqual(YBP.roundYen(eggs), 7115);
assert.strictEqual(YBP.round1(YBP.pctChange(99.4, 139.7)), 40.5);

/* 3. Private rent fell, so the same yen buys slightly more. */
var rent = YBP.yenBuysNow(10000, 100.9, 100.7);
assert.strictEqual(YBP.roundYen(rent), 10020);
assert.strictEqual(YBP.round1(YBP.pctChange(100.9, 100.7)), -0.2);

/* Amount is an input, not a constant baked into the ratio. */
assert.strictEqual(YBP.roundYen(YBP.yenBuysNow(2500, 85.1, 206.9)), 1028);

var res = YBP.calc({ amount: "10000" });
assert.strictEqual(res.items[0].id, "rice-b");
assert.strictEqual(res.items[res.items.length - 1].id, "rent");
assert.strictEqual(res.items.length, D.items.length);
for (var i = 1; i < res.items.length; i++) {
  assert.ok(res.items[i - 1].pct >= res.items[i].pct, "not sorted by biggest rise");
}
assert.strictEqual(YBP.fmtPct(res.pricesPct), "+14.0%");
assert.strictEqual(YBP.fmtPct(res.nominalPct), "+12.7%");
assert.strictEqual(YBP.fmtPct(res.realPct), "\u22123.3%");
assert.strictEqual(YBP.fmtPct(res.corePct), "+12.9%");
assert.strictEqual(YBP.fmtYen(res.items[0].buysNow), "\u00a54,113");

assert.strictEqual(YBP.calc({ amount: "0" }).error.length > 0, true);
assert.strictEqual(YBP.calc({ amount: "-5" }).error.length > 0, true);
assert.strictEqual(YBP.calc({ amount: "" }).error.length > 0, true);
assert.strictEqual(YBP.calc({}).error.length > 0, true);

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(html.indexOf("https://akiba-labs.github.io/yen-buying-power/") !== -1);
assert.ok(html.indexOf("stat_infid=000032103938") !== -1);
assert.ok(html.indexOf("sankou25cr.pdf") !== -1);
assert.ok(html.indexOf("FAQPage") !== -1);
assert.ok(html.indexOf("not financial advice") !== -1);
assert.ok(html.indexOf("official averages") !== -1);
assert.ok(html.indexOf("savings-japan/") !== -1);
assert.strictEqual(html.indexOf("vercel.app"), -1);

console.log("ok: " + D.items.length + " items, rice B ¥10,000 → " + YBP.fmtYen(riceB) + ", eggs " + YBP.fmtYen(eggs) + ", rent " + YBP.fmtYen(rent));
