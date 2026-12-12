/* Yen buying power: pure functions. No network. Index levels live in data.js. */
var YBP = (function () {
  var D = (typeof YBP_DATA !== "undefined") ? YBP_DATA : require("./data.js");

  function pctChange(indexFrom, indexTo) {
    return (indexTo / indexFrom - 1) * 100;
  }

  /* ¥amount in the earlier year buys what this many yen buy in the later year. */
  function yenBuysNow(amount, indexFrom, indexTo) {
    return amount * indexFrom / indexTo;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function roundYen(n) {
    return Math.round(n);
  }

  function fmtPct(n) {
    var r = round1(n);
    var body = Math.abs(r).toFixed(1) + "%";
    if (r > 0) return "+" + body;
    if (r < 0) return "\u2212" + body;
    return body;
  }

  function fmtYen(n) {
    return "\u00a5" + roundYen(n).toLocaleString("en-US");
  }

  function rowFor(item, amount) {
    var pct = pctChange(item.index2015, item.indexLatest);
    var buysNow = yenBuysNow(amount, item.index2015, item.indexLatest);
    return {
      id: item.id,
      ja: item.ja,
      en: item.en,
      code: item.code,
      index2015: item.index2015,
      indexLatest: item.indexLatest,
      pct: pct,
      buysNow: buysNow,
      asMuchPct: (item.index2015 / item.indexLatest) * 100
    };
  }

  function calc(input) {
    var amount = Number(input && input.amount);
    if (!(amount > 0) || !isFinite(amount)) {
      return { error: "Enter an amount of yen above 0.（0より大きい金額を入力してください）" };
    }
    var items = D.items.map(function (it) { return rowFor(it, amount); });
    items.sort(function (a, b) { return b.pct - a.pct || a.code.localeCompare(b.code); });
    var all = D.overall.allItems, core = D.overall.lessFresh, exRent = D.overall.lessImputedRent;
    return {
      amount: amount,
      items: items,
      pricesPct: pctChange(all.index2015, all.indexLatest),
      corePct: pctChange(core.index2015, core.indexLatest),
      exRentPct: pctChange(exRent.index2015, exRent.indexLatest),
      nominalPct: pctChange(D.wages.nominal.index2015, D.wages.nominal.indexLatest),
      realPct: pctChange(D.wages.real.index2015, D.wages.real.indexLatest),
      realAllItemsPct: pctChange(D.wages.realAllItems.index2015, D.wages.realAllItems.indexLatest),
      allItems: rowFor(all, amount),
      lessFresh: rowFor(core, amount),
      lessImputedRent: rowFor(exRent, amount)
    };
  }

  return {
    DATA: D,
    pctChange: pctChange,
    yenBuysNow: yenBuysNow,
    round1: round1,
    roundYen: roundYen,
    fmtPct: fmtPct,
    fmtYen: fmtYen,
    calc: calc
  };
})();
if (typeof module !== "undefined") module.exports = YBP;
