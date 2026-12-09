/* Savings in Japan: calc logic. Pure functions, no network. Data in data.js (official e-Stat figures). */
var SJ = (function () {
  var D = (typeof SJ_DATA !== 'undefined') ? SJ_DATA : require('./data.js');
  function toJPY(amount, currency, fx) {
    var a = Number(amount) || 0;
    if (currency === 'USD') { var r = Number(fx); if (!(r > 0)) return NaN; return a * r; }
    return a;
  }
  // input: {savings, income, currency:'JPY'|'USD', fx, household:'single'|'couple', housing:'rent'|'own'}
  function calc(input) {
    var cur = input.currency === 'USD' ? 'USD' : 'JPY';
    var savings = toJPY(input.savings, cur, input.fx);
    var income = toJPY(input.income || 0, cur, input.fx);
    if (!(savings >= 0) || !(income >= 0)) return { error: 'Enter a positive savings amount' + (cur === 'USD' ? ' and an FX rate above 0' : '') + '.' };
    var single = input.household === 'single', renter = input.housing !== 'own';
    var rows = D.prefs.map(function (p) {
      var living = single ? Math.round(p.living2 * D.singleRatio) : p.living2;
      var rent = renter ? p.rent : 0;
      var cost = living + rent;
      var gap = cost - income;
      var forever = gap <= 0;
      var months = forever ? Infinity : savings / gap;
      return { code: p.code, en: p.en, ja: p.ja, city: p.city, living: living, rent: rent, cost: cost, gap: Math.max(gap, 0), forever: forever, months: months };
    });
    rows.sort(function (a, b) { return b.months - a.months || a.cost - b.cost; });
    rows.forEach(function (r, i) { r.rank = i + 1; });
    return { savingsJPY: savings, incomeJPY: income, rows: rows, foreverCount: rows.filter(function (r) { return r.forever; }).length };
  }
  function fmtDuration(months) {
    if (months === Infinity) return 'lasts forever';
    if (!(months >= 0)) return '-';
    var m = Math.floor(months), y = Math.floor(m / 12), mm = m % 12;
    if (m < 1) return 'under 1 month';
    return (y ? y + (y === 1 ? ' year' : ' years') : '') + (y && mm ? ' ' : '') + (mm ? mm + (mm === 1 ? ' month' : ' months') : '');
  }
  return { DATA: D, calc: calc, toJPY: toJPY, fmtDuration: fmtDuration };
})();
if (typeof module !== 'undefined') module.exports = SJ;
