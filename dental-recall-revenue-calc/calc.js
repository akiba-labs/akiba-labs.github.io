/* Dental hygiene recall and unfilled chair-time revenue calculator.
   Pure arithmetic on the caller's own numbers. Runs in the browser.
   Nothing is sent or stored. Defaults are editable example assumptions,
   not a survey, not a recall benchmark, and not a clinic statistic. */
(function (root) {
  var RANGE = 0.25;
  var MONTHS_PER_YEAR = 12;

  var DEFAULTS = {
    activePatients: 1500,
    overduePct: 25,
    hygieneChairs: 2,
    unfilledSlotsPerWeek: 8,
    weeksPerMonth: 4.33,
    hygieneValue: 150,
    convertPct: 30,
    restorativeValue: 400,
    currentRatePct: 20,
    targetRatePct: 50
  };

  var SCRIPTS = [
    {
      id: "touch1sms",
      touch: 1,
      channel: "SMS",
      title: "Touch 1: 6-month recall due (SMS)",
      text: "Hi [First name], this is [Practice name]. You are due for a 6-month hygiene visit. Reply YES or call [phone] to pick a time. Reply STOP to opt out."
    },
    {
      id: "touch1email",
      touch: 1,
      channel: "Email",
      title: "Touch 1: 6-month recall due (email)",
      text: "Subject: Time to book your 6-month hygiene visit\n\nHi [First name],\n\nThis is [Practice name]. Our records show you are due for a 6-month hygiene visit. Reply to this email or call [phone] and we will find a time that works.\n\nIf you already booked, you can ignore this note.\n\n[Practice name]\n[phone]"
    },
    {
      id: "touch2sms",
      touch: 2,
      channel: "SMS",
      title: "Touch 2: 9-month overdue check-in (SMS)",
      text: "Hi [First name], checking in from [Practice name]. If you still want a hygiene visit, reply with a day that works or call [phone]. No pressure. Reply STOP to opt out."
    },
    {
      id: "touch3sms",
      touch: 3,
      channel: "SMS",
      title: "Touch 3: last-minute hygiene chair-fill (SMS)",
      text: "[Practice name]: a hygiene opening just came up [day/time]. Reply YES if you want it, or call [phone]. Reply STOP to opt out."
    }
  ];

  var PRIVACY_NOTE = "Send recall texts only to patients who opted in to messages from the practice. Keep SMS to the minimum necessary: no treatment, tooth, diagnosis, insurance, or other clinical detail. A first name and a general hygiene-visit reminder are enough. Honor STOP and other opt-out replies. This page is an educational and operational estimate, not legal, financial, or HIPAA advice, and not a TCPA determination for your office.";

  function readNum(v) {
    if (typeof v === "number") return isFinite(v) ? v : null;
    if (v == null) return null;
    var s = String(v).trim();
    if (s === "") return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function blank(v) {
    return v == null || (typeof v === "string" && v.trim() === "");
  }

  function takeNonNeg(v, label) {
    if (blank(v)) return { value: 0 };
    var n = readNum(v);
    if (n === null) return { error: "Enter a number for " + label + "." };
    if (n < 0) return { error: label + " cannot be negative." };
    return { value: n };
  }

  function takePct(v, label) {
    if (blank(v)) return { value: 0 };
    var n = readNum(v);
    if (n === null) return { error: "Enter a number for " + label + "." };
    if (n < 0 || n > 100) return { error: label + " must be from 0 to 100." };
    return { value: n };
  }

  function cents(n) {
    return Math.round(n * 100) / 100;
  }

  function money(n) {
    var rounded = cents(n);
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(rounded);
  }

  function fmt2(n) {
    var r = Math.round(n * 100) / 100;
    return r.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtTrim(n) {
    var rounded = Math.round(n * 10000) / 10000;
    return rounded.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  }

  function clampPct(n) {
    if (n < 0) return 0;
    if (n > 100) return 100;
    return n;
  }

  function incrementalRate(currentRatePct, targetRatePct) {
    var gap = targetRatePct - currentRatePct;
    return gap > 0 ? gap : 0;
  }

  function chairRevenue(slotsPerWeek, weeksPerMonth, hygieneValue) {
    var slotsPerMonth = slotsPerWeek * weeksPerMonth;
    return {
      slotsPerMonth: slotsPerMonth,
      monthly: slotsPerMonth * hygieneValue,
      annual: slotsPerMonth * hygieneValue * MONTHS_PER_YEAR
    };
  }

  function recoverableFrom(overduePool, ratePct, hygieneValue, convertPct, restorativeValue) {
    var patients = overduePool * (ratePct / 100);
    var hygiene = patients * hygieneValue;
    var restorative = patients * (convertPct / 100) * restorativeValue;
    return {
      ratePct: ratePct,
      patients: patients,
      hygiene: hygiene,
      restorative: restorative,
      total: hygiene + restorative
    };
  }

  function calc(input) {
    input = input || {};

    var active = takeNonNeg(input.activePatients, "Active patients in the practice");
    if (active.error) return active;
    var overdue = takePct(input.overduePct, "Percent of active patients overdue for 6-month hygiene recall");
    if (overdue.error) return overdue;
    var chairs = takeNonNeg(input.hygieneChairs, "Hygiene chairs");
    if (chairs.error) return chairs;
    var slots = takeNonNeg(input.unfilledSlotsPerWeek, "Average unfilled hygiene slots per week");
    if (slots.error) return slots;
    var weeks = takeNonNeg(
      input.weeksPerMonth == null ? DEFAULTS.weeksPerMonth : input.weeksPerMonth,
      "Weeks counted in a month"
    );
    if (weeks.error) return weeks;
    var hygieneValue = takeNonNeg(input.hygieneValue, "Average hygiene visit value");
    if (hygieneValue.error) return hygieneValue;
    var convert = takePct(input.convertPct, "Percent of hygiene visits that convert to diagnosed restorative treatment");
    if (convert.error) return convert;
    var restorativeValue = takeNonNeg(input.restorativeValue, "Average restorative case value");
    if (restorativeValue.error) return restorativeValue;
    var currentRate = takePct(input.currentRatePct, "Current manual reactivation rate");
    if (currentRate.error) return currentRate;
    var targetRate = takePct(input.targetRatePct, "Target automated or consistent recall reactivation rate");
    if (targetRate.error) return targetRate;

    var overduePool = active.value * (overdue.value / 100);
    var gapRate = incrementalRate(currentRate.value, targetRate.value);
    var lowGap = clampPct(gapRate * (1 - RANGE));
    var highGap = clampPct(gapRate * (1 + RANGE));
    var highClamped = gapRate * (1 + RANGE) > 100;

    var midChair = chairRevenue(slots.value, weeks.value, hygieneValue.value);
    var lowChair = chairRevenue(slots.value * (1 - RANGE), weeks.value, hygieneValue.value);
    var highChair = chairRevenue(slots.value * (1 + RANGE), weeks.value, hygieneValue.value);

    var midRec = recoverableFrom(overduePool, gapRate, hygieneValue.value, convert.value, restorativeValue.value);
    var lowRec = recoverableFrom(overduePool, lowGap, hygieneValue.value, convert.value, restorativeValue.value);
    var highRec = recoverableFrom(overduePool, highGap, hygieneValue.value, convert.value, restorativeValue.value);

    var currentReactivated = overduePool * (currentRate.value / 100);
    var targetReactivated = overduePool * (targetRate.value / 100);

    var slotsPerChair = null;
    if (chairs.value > 0) slotsPerChair = slots.value / chairs.value;

    var seatablePatients = midRec.patients;
    var capacityNote = "";
    if (midChair.slotsPerMonth === 0 && midRec.patients > 0) {
      seatablePatients = 0;
      capacityNote = "Unfilled hygiene slots are 0, so recovered patients still need an open chair before this revenue can be seated.";
    } else if (midRec.patients > midChair.slotsPerMonth) {
      seatablePatients = midChair.slotsPerMonth;
      capacityNote = "Recovered patients from the overdue pool (" + fmt2(midRec.patients) +
        ") are more than this month's unfilled hygiene slots (" + fmt2(midChair.slotsPerMonth) +
        "). Only " + fmt2(seatablePatients) + " of those recovered visits fit in the unfilled slots entered. The recoverable figures above are not reduced by that cap.";
    } else if (midRec.patients > 0) {
      capacityNote = "On these numbers, recovered patients from the overdue pool fit inside this month's unfilled hygiene slots. A recovered visit still has to be booked and kept.";
    } else {
      capacityNote = "No incremental recovered patients are counted, so chair capacity is not the limit on these numbers.";
    }

    if (
      !isFinite(overduePool) || !isFinite(gapRate) ||
      !isFinite(midChair.monthly) || !isFinite(lowChair.monthly) || !isFinite(highChair.monthly) ||
      !isFinite(midRec.total) || !isFinite(lowRec.total) || !isFinite(highRec.total) ||
      !isFinite(midChair.annual) || !isFinite(midRec.total * MONTHS_PER_YEAR)
    ) {
      return { error: "That number is too large to calculate." };
    }

    var monthlyRecoverable = midRec.total;
    var annualRecoverable = monthlyRecoverable * MONTHS_PER_YEAR;
    var lowMonthlyRecoverable = lowRec.total;
    var highMonthlyRecoverable = highRec.total;
    var lowAnnualRecoverable = lowMonthlyRecoverable * MONTHS_PER_YEAR;
    var highAnnualRecoverable = highMonthlyRecoverable * MONTHS_PER_YEAR;

    var plain = [];
    plain.push(
      "Overdue patient pool = active patients × the overdue percent = " +
      fmtTrim(active.value) + " × " + fmtTrim(overdue.value) + "% = " + fmt2(overduePool) +
      ". This is a count of patients currently overdue, not a monthly flow."
    );
    plain.push(
      "Unfilled hygiene slots per month = unfilled slots per week × weeks counted in a month = " +
      fmtTrim(slots.value) + " × " + fmtTrim(weeks.value) + " = " + fmt2(midChair.slotsPerMonth) +
      ". 4.33, if that is the weeks figure still in the form, is 52 ÷ 12 rounded. It is not a measured recall volume."
    );
    if (slotsPerChair == null) {
      plain.push(
        "Hygiene chairs are 0, so unfilled slots per chair is not a number. Nothing is divided by zero. Chair-time revenue still uses the unfilled slot count."
      );
    } else {
      plain.push(
        "Unfilled slots per chair per week = unfilled slots per week ÷ hygiene chairs = " +
        fmtTrim(slots.value) + " ÷ " + fmtTrim(chairs.value) + " = " + fmt2(slotsPerChair) +
        ". Chairs are not multiplied into the revenue. Revenue uses the unfilled slot count you entered."
      );
    }
    plain.push(
      "Monthly unfilled hygiene chair-time revenue lost = unfilled slots per month × hygiene visit value = " +
      fmt2(midChair.slotsPerMonth) + " × " + money(hygieneValue.value) + " = " + money(midChair.monthly) + "."
    );
    plain.push(
      "Annual unfilled chair-time revenue lost = monthly × 12 = " + money(midChair.annual) +
      ". That is this month times 12, not a forecast."
    );
    plain.push(
      "Low and high for chair-time move only the unfilled slot count, 25% down and 25% up. Hygiene visit value and weeks stay as entered. Low monthly = " +
      money(lowChair.monthly) + ". High monthly = " + money(highChair.monthly) +
      ". This is a plain range, not a statistical confidence interval."
    );
    plain.push(
      "Incremental reactivation rate = target rate − current rate, and not below 0 = " +
      fmtTrim(targetRate.value) + "% − " + fmtTrim(currentRate.value) + "% = " + fmtTrim(gapRate) + "%."
    );
    if (targetRate.value < currentRate.value) {
      plain.push(
        "The target rate is below the current rate, so the incremental rate is 0. This page does not count a negative recovery."
      );
    } else if (targetRate.value === currentRate.value) {
      plain.push(
        "The target rate equals the current rate, so the incremental rate is 0. Recoverable revenue from raising the rate is 0 on these numbers."
      );
    }
    plain.push(
      "Patients already reactivated at the current rate = overdue pool × current rate = " +
      fmt2(overduePool) + " × " + fmtTrim(currentRate.value) + "% = " + fmt2(currentReactivated) + "."
    );
    plain.push(
      "Patients reactivated at the target rate = overdue pool × target rate = " +
      fmt2(overduePool) + " × " + fmtTrim(targetRate.value) + "% = " + fmt2(targetReactivated) + "."
    );
    plain.push(
      "Incremental recovered patients = overdue pool × incremental rate = " +
      fmt2(overduePool) + " × " + fmtTrim(gapRate) + "% = " + fmt2(midRec.patients) + "."
    );
    plain.push(
      "Recoverable hygiene revenue = incremental recovered patients × hygiene visit value = " +
      fmt2(midRec.patients) + " × " + money(hygieneValue.value) + " = " + money(midRec.hygiene) + "."
    );
    plain.push(
      "Recoverable downstream restorative revenue = incremental recovered patients × conversion percent × restorative case value = " +
      fmt2(midRec.patients) + " × " + fmtTrim(convert.value) + "% × " + money(restorativeValue.value) +
      " = " + money(midRec.restorative) + "."
    );
    plain.push(
      "Recoverable hygiene + restorative = " + money(midRec.hygiene) + " + " + money(midRec.restorative) +
      " = " + money(midRec.total) + ". If that overdue pool is worked this month, that total is the monthly recoverable figure."
    );
    plain.push(
      "Annual recoverable = monthly recoverable × 12 = " + money(annualRecoverable) +
      ". That assumes a similar overdue pool each month. It is this month times 12, not a forecast, and not a promise that the same patients stay overdue."
    );
    plain.push(
      "Low and high for recoverable revenue move only the incremental reactivation rate, 25% down and 25% up" +
      (highClamped ? ", with the high rate stopped at 100%" : "") +
      ". Low incremental rate = " + fmtTrim(lowGap) + "%. High incremental rate = " + fmtTrim(highGap) +
      "%. Low monthly recoverable = " + money(lowMonthlyRecoverable) + ". High monthly recoverable = " +
      money(highMonthlyRecoverable) + ". Overdue counts, visit values, and the conversion percent stay as entered."
    );
    plain.push(capacityNote);
    plain.push(
      "Recoverable revenue is not cash until the patient books, keeps the hygiene visit, and any diagnosed restorative treatment is accepted. Empty chair time is not collected production."
    );
    plain.push(
      "Every figure is a number you entered, or an example assumption still in the form. None of them is a published average, a recall benchmark, or a study."
    );

    var sentence;
    if (slots.value === 0 && gapRate === 0) {
      sentence = "No unfilled hygiene slots and no incremental reactivation are entered, so chair-time revenue lost and recoverable recall revenue are 0 on these numbers.";
    } else if (slots.value === 0) {
      sentence = "No unfilled hygiene slots are entered, so chair-time revenue lost is 0. Recoverable hygiene plus restorative from the overdue pool is " +
        money(midRec.total) + " this month if that pool is worked (" + money(lowMonthlyRecoverable) +
        " to " + money(highMonthlyRecoverable) + ").";
    } else if (gapRate === 0) {
      sentence = "Unfilled hygiene chair time is " + money(midChair.monthly) + " a month (" +
        money(lowChair.monthly) + " to " + money(highChair.monthly) +
        "). The target reactivation rate is not above the current rate, so incremental recoverable recall revenue is 0.";
    } else {
      sentence = "Unfilled hygiene chair time is " + money(midChair.monthly) + " a month (" +
        money(lowChair.monthly) + " to " + money(highChair.monthly) +
        "). Raising reactivation from " + fmtTrim(currentRate.value) + "% to " + fmtTrim(targetRate.value) +
        "% on the overdue pool is " + money(midRec.total) + " recoverable hygiene plus restorative this month (" +
        money(lowMonthlyRecoverable) + " to " + money(highMonthlyRecoverable) + ").";
    }

    var lines = [];
    lines.push("Dental Hygiene Recall & Unfilled Chair-Time Revenue Calculator");
    lines.push(sentence);
    lines.push("");
    lines.push("Active patients: " + fmtTrim(active.value));
    lines.push("Overdue patient pool: " + fmt2(overduePool) + " (" + fmtTrim(overdue.value) + "% of active patients)");
    lines.push("Hygiene chairs: " + fmtTrim(chairs.value));
    lines.push("Unfilled hygiene slots per week: " + fmtTrim(slots.value));
    lines.push("Unfilled hygiene slots per month: " + fmt2(midChair.slotsPerMonth));
    if (slotsPerChair == null) {
      lines.push("Unfilled slots per chair per week: not a number (hygiene chairs are 0)");
    } else {
      lines.push("Unfilled slots per chair per week: " + fmt2(slotsPerChair));
    }
    lines.push("Monthly unfilled chair-time revenue lost: " + money(midChair.monthly) + " (" + money(lowChair.monthly) + " to " + money(highChair.monthly) + ")");
    lines.push("Annual unfilled chair-time revenue lost: " + money(midChair.annual) + " (" + money(lowChair.annual) + " to " + money(highChair.annual) + ")");
    lines.push("");
    lines.push("Current manual reactivation rate: " + fmtTrim(currentRate.value) + "%");
    lines.push("Target reactivation rate: " + fmtTrim(targetRate.value) + "%");
    lines.push("Incremental reactivation rate: " + fmtTrim(gapRate) + "%");
    lines.push("Incremental recovered patients: " + fmt2(midRec.patients) + " (" + fmt2(lowRec.patients) + " to " + fmt2(highRec.patients) + ")");
    lines.push("Recoverable hygiene revenue: " + money(midRec.hygiene));
    lines.push("Recoverable downstream restorative revenue: " + money(midRec.restorative));
    lines.push("Monthly recoverable hygiene + restorative: " + money(monthlyRecoverable) + " (" + money(lowMonthlyRecoverable) + " to " + money(highMonthlyRecoverable) + ")");
    lines.push("Annual recoverable hygiene + restorative: " + money(annualRecoverable) + " (" + money(lowAnnualRecoverable) + " to " + money(highAnnualRecoverable) + ")");
    lines.push(capacityNote);
    lines.push("");
    lines.push("3-Touch Front-Desk Recall Script Pack:");
    for (var i = 0; i < SCRIPTS.length; i++) {
      lines.push(SCRIPTS[i].title);
      lines.push(SCRIPTS[i].text);
      lines.push("");
    }
    lines.push(PRIVACY_NOTE);
    lines.push("Educational estimate only. Not legal, financial, or HIPAA advice. Numbers are user-entered estimates.");
    lines.push("Nothing was stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-recall-revenue-calc/");

    return {
      error: "",
      activePatients: active.value,
      overduePct: overdue.value,
      hygieneChairs: chairs.value,
      unfilledSlotsPerWeek: slots.value,
      weeksPerMonth: weeks.value,
      hygieneValue: hygieneValue.value,
      convertPct: convert.value,
      restorativeValue: restorativeValue.value,
      currentRatePct: currentRate.value,
      targetRatePct: targetRate.value,
      overduePool: overduePool,
      slotsPerMonth: midChair.slotsPerMonth,
      lowSlotsPerMonth: lowChair.slotsPerMonth,
      highSlotsPerMonth: highChair.slotsPerMonth,
      slotsPerChair: slotsPerChair,
      monthlyChairLost: midChair.monthly,
      lowMonthlyChairLost: lowChair.monthly,
      highMonthlyChairLost: highChair.monthly,
      annualChairLost: midChair.annual,
      lowAnnualChairLost: lowChair.annual,
      highAnnualChairLost: highChair.annual,
      incrementalRatePct: gapRate,
      lowIncrementalRatePct: lowGap,
      highIncrementalRatePct: highGap,
      highClamped: highClamped,
      currentReactivated: currentReactivated,
      targetReactivated: targetReactivated,
      recoveredPatients: midRec.patients,
      lowRecoveredPatients: lowRec.patients,
      highRecoveredPatients: highRec.patients,
      recoverableHygiene: midRec.hygiene,
      recoverableRestorative: midRec.restorative,
      monthlyRecoverable: monthlyRecoverable,
      lowMonthlyRecoverable: lowMonthlyRecoverable,
      highMonthlyRecoverable: highMonthlyRecoverable,
      annualRecoverable: annualRecoverable,
      lowAnnualRecoverable: lowAnnualRecoverable,
      highAnnualRecoverable: highAnnualRecoverable,
      lowRecoverableHygiene: lowRec.hygiene,
      highRecoverableHygiene: highRec.hygiene,
      lowRecoverableRestorative: lowRec.restorative,
      highRecoverableRestorative: highRec.restorative,
      seatablePatients: seatablePatients,
      capacityNote: capacityNote,
      sentence: sentence,
      plain: plain,
      scripts: SCRIPTS,
      privacyNote: PRIVACY_NOTE,
      summary: lines.join("\n")
    };
  }

  var api = {
    RANGE: RANGE,
    MONTHS_PER_YEAR: MONTHS_PER_YEAR,
    DEFAULTS: DEFAULTS,
    SCRIPTS: SCRIPTS,
    PRIVACY_NOTE: PRIVACY_NOTE,
    incrementalRate: incrementalRate,
    clampPct: clampPct,
    calc: calc,
    money: money,
    cents: cents,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DRRC = api;
})(this);
