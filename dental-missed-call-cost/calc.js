/* Dental missed-call cost. Pure arithmetic on the caller's own numbers.
   Runs in the browser; nothing is sent or stored. Defaults are example
   assumptions, not measured averages. */
(function (root) {
  var RANGE = 0.25;
  var DEFAULTS = {
    mode: "daily",
    callsPerDay: 20,
    daysPerWeek: 5,
    weeksPerMonth: 4.33,
    unansweredPct: 25,
    missedCallsPerMonth: 100,
    afterHoursSharePct: 50,
    newPatientPct: 30,
    bookingRatePct: 50,
    patientValue: 500,
    currency: "USD"
  };

  function readNum(v) {
    if (typeof v === "number") return isFinite(v) ? v : null;
    if (v == null) return null;
    var s = String(v).trim();
    if (s === "") return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function takeCount(v, label) {
    var n = readNum(v);
    if (n === null) return { error: "Enter a number for " + label + "." };
    if (n < 0) return { error: label + " cannot be negative." };
    return { value: n };
  }

  function takePct(v, label) {
    var n = readNum(v);
    if (n === null) return { error: "Enter a number for " + label + "." };
    if (n < 0 || n > 100) return { error: label + " must be from 0 to 100." };
    return { value: n };
  }

  function cleanCurrency(v) {
    if (v == null || String(v).trim() === "") return { value: "USD" };
    var code = String(v).trim().toUpperCase();
    if (code.length > 12) return { error: "Use a short currency code such as USD." };
    return { value: code };
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function fmt2(n) {
    var r = Math.round(n * 100) / 100;
    return r.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtTrim(n) {
    var rounded = Math.round(n * 10000) / 10000;
    var s = rounded.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function money(n, currency) {
    var rounded = Math.round(n);
    var cleaned = cleanCurrency(currency);
    var code = cleaned.value || "USD";
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: code,
        maximumFractionDigits: 0,
        minimumFractionDigits: 0
      }).format(rounded);
    } catch (e) {
      return rounded.toLocaleString("en-US") + " " + code;
    }
  }

  function calc(input) {
    input = input || {};
    var mode = input.mode == null || String(input.mode).trim() === "" ? "daily" : String(input.mode).trim();
    if (mode !== "daily" && mode !== "missed") {
      return { error: "Choose calls per day, or missed calls per month." };
    }

    var daysPerWeek, weeksPerMonth, callsPerDay, unansweredPct, callsPerMonth, missedPerMonth, missedEntered;
    if (mode === "daily") {
      var dCalls = takeCount(input.callsPerDay, "Calls per day");
      if (dCalls.error) return dCalls;
      var dDays = takeCount(input.daysPerWeek, "Days per week");
      if (dDays.error) return dDays;
      var dWeeks = takeCount(input.weeksPerMonth, "Weeks in a month");
      if (dWeeks.error) return dWeeks;
      var dUn = takePct(input.unansweredPct, "Percent of calls unanswered");
      if (dUn.error) return dUn;
      callsPerDay = dCalls.value;
      daysPerWeek = dDays.value;
      weeksPerMonth = dWeeks.value;
      unansweredPct = dUn.value;
      callsPerMonth = callsPerDay * daysPerWeek * weeksPerMonth;
      missedPerMonth = callsPerMonth * (unansweredPct / 100);
      missedEntered = null;
    } else {
      var dMissed = takeCount(input.missedCallsPerMonth, "Missed calls per month");
      if (dMissed.error) return dMissed;
      callsPerDay = null;
      daysPerWeek = null;
      weeksPerMonth = null;
      unansweredPct = null;
      callsPerMonth = null;
      missedEntered = dMissed.value;
      missedPerMonth = missedEntered;
    }

    var dAfter = takePct(input.afterHoursSharePct, "After-hours share of missed calls");
    if (dAfter.error) return dAfter;
    var dNew = takePct(input.newPatientPct, "Percent of callers who are new patients");
    if (dNew.error) return dNew;
    var dBook = takePct(input.bookingRatePct, "Booking rate of new-patient callers");
    if (dBook.error) return dBook;
    var dValue = takeCount(input.patientValue, "Average first-year value of a new patient");
    if (dValue.error) return dValue;
    var dCur = cleanCurrency(input.currency);
    if (dCur.error) return dCur;

    var afterHoursSharePct = dAfter.value;
    var newPatientPct = dNew.value;
    var bookingRatePct = dBook.value;
    var patientValue = dValue.value;
    var currency = dCur.value;

    var newPatientCalls = missedPerMonth * (newPatientPct / 100);
    var booking = bookingRatePct / 100;
    var missedNewPatients = newPatientCalls * booking;
    var lostRevenue = missedNewPatients * patientValue;

    var rawLow = bookingRatePct * (1 - RANGE);
    var rawHigh = bookingRatePct * (1 + RANGE);
    var lowBookingPct = rawLow < 0 ? 0 : rawLow;
    var highBookingPct = rawHigh > 100 ? 100 : rawHigh;
    var lowPatients = newPatientCalls * (lowBookingPct / 100);
    var highPatients = newPatientCalls * (highBookingPct / 100);
    var lowRevenue = lowPatients * patientValue;
    var highRevenue = highPatients * patientValue;
    var highClamped = rawHigh > 100;

    var share = afterHoursSharePct / 100;
    var afterHoursMissed = missedPerMonth * share;
    var afterHoursPatients = missedNewPatients * share;
    var afterHoursRevenue = lostRevenue * share;
    var afterHoursLowPatients = lowPatients * share;
    var afterHoursHighPatients = highPatients * share;
    var afterHoursLowRevenue = lowRevenue * share;
    var afterHoursHighRevenue = highRevenue * share;

    var val = money(patientValue, currency);
    var plain = [];
    if (mode === "daily") {
      plain.push(
        "Calls per month = " + fmtTrim(callsPerDay) + " calls a day × " + fmtTrim(daysPerWeek) +
        " days a week × " + fmtTrim(weeksPerMonth) + " weeks = " + fmt2(callsPerMonth) + "."
      );
      plain.push(
        "Missed calls per month = " + fmtTrim(callsPerDay) + " × " + fmtTrim(daysPerWeek) + " × " +
        fmtTrim(weeksPerMonth) + " × " + fmtTrim(unansweredPct) + "% unanswered = " + fmt2(missedPerMonth) + "."
      );
    } else {
      plain.push(
        "Missed calls per month = " + fmtTrim(missedEntered) +
        ", the count you entered. The unanswered percent is not applied again."
      );
    }
    plain.push(
      "Missed new patients per month = missed calls × " + fmtTrim(newPatientPct) +
      "% new-patient callers × " + fmtTrim(bookingRatePct) + "% booking rate = " + fmt2(missedNewPatients) + "."
    );
    plain.push(
      "Lost revenue per month = that count × " + val + " first-year value = " +
      money(lostRevenue, currency) + ". Revenue multiplies the exact count, then rounds to the nearest unit. Counts on screen are rounded to two decimals."
    );
    plain.push(
      "Low uses a booking rate of " + fmtTrim(lowBookingPct) + "% (25% below " + fmtTrim(bookingRatePct) +
      "%). That is " + fmt2(lowPatients) + " missed new patients and " + money(lowRevenue, currency) + "."
    );
    plain.push(
      "High uses a booking rate of " + fmtTrim(highBookingPct) + "% (25% above " + fmtTrim(bookingRatePct) +
      "%" + (highClamped ? ", stopped at 100%" : "") + "). That is " + fmt2(highPatients) +
      " missed new patients and " + money(highRevenue, currency) + "."
    );
    plain.push(
      "After hours is " + fmtTrim(afterHoursSharePct) + "% of those missed calls (" + fmt2(afterHoursMissed) +
      "). The same rates give " + fmt2(afterHoursPatients) + " missed new patients and " +
      money(afterHoursRevenue, currency) + " after hours (" + money(afterHoursLowRevenue, currency) +
      " to " + money(afterHoursHighRevenue, currency) + ")."
    );
    plain.push(
      "Twelve months like this one would be " + money(lostRevenue * 12, currency) +
      " at the booking rate you entered, or " + money(lowRevenue * 12, currency) + " to " +
      money(highRevenue * 12, currency) + " across the range. That is this month times 12, not a forecast."
    );
    plain.push(
      "Every figure is a number you entered, or an example assumption still in the form. None of them is a published average or a study."
    );

    return {
      error: "",
      mode: mode,
      currency: currency,
      rangeFraction: RANGE,
      callsPerDay: callsPerDay,
      daysPerWeek: daysPerWeek,
      weeksPerMonth: weeksPerMonth,
      unansweredPct: unansweredPct,
      missedCallsPerMonth: missedEntered,
      callsPerMonth: callsPerMonth,
      missedPerMonth: missedPerMonth,
      afterHoursSharePct: afterHoursSharePct,
      newPatientPct: newPatientPct,
      bookingRatePct: bookingRatePct,
      patientValue: patientValue,
      newPatientCalls: newPatientCalls,
      missedNewPatients: missedNewPatients,
      lostRevenue: lostRevenue,
      lowBookingPct: lowBookingPct,
      highBookingPct: highBookingPct,
      highClamped: highClamped,
      lowPatients: lowPatients,
      highPatients: highPatients,
      lowRevenue: lowRevenue,
      highRevenue: highRevenue,
      afterHoursMissed: afterHoursMissed,
      afterHoursPatients: afterHoursPatients,
      afterHoursRevenue: afterHoursRevenue,
      afterHoursLowPatients: afterHoursLowPatients,
      afterHoursHighPatients: afterHoursHighPatients,
      afterHoursLowRevenue: afterHoursLowRevenue,
      afterHoursHighRevenue: afterHoursHighRevenue,
      lostRevenueYear: lostRevenue * 12,
      lowRevenueYear: lowRevenue * 12,
      highRevenueYear: highRevenue * 12,
      plain: plain
    };
  }

  var api = {
    DEFAULTS: DEFAULTS,
    RANGE: RANGE,
    calc: calc,
    money: money,
    round1: round1,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DMCC = api;
})(this);
