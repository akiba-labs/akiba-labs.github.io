/* Dental no-show and short-notice cancellation waitlist calculator.
   Pure arithmetic on the caller's own numbers. Runs in the browser.
   Nothing is sent or stored. Defaults are editable example assumptions,
   not a survey, not an industry no-show rate, and not a clinic statistic. */
(function (root) {
  var RANGE = 0.25;
  var MONTHS_PER_YEAR = 12;

  var DEFAULTS = {
    weeklyAppointments: 80,
    noShowPct: 8,
    shortNoticePct: 5,
    avgValue: 200,
    useMix: false,
    hygieneSharePct: 60,
    hygieneValue: 150,
    restorativeValue: 275,
    waitlistMinutes: 8,
    manualFillPct: 30,
    hourlyWage: 22,
    autoFillPct: 55,
    weeksPerMonth: 4.33
  };

  var SCRIPTS = [
    {
      id: "smsSameDay",
      title: "Same-day chair opening (SMS)",
      text: "[Practice name]: a chair opening just came up today at [time]. Reply YES if you want it, or call [phone]. Reply STOP to opt out."
    },
    {
      id: "smsNextDay",
      title: "Next-day chair opening (SMS)",
      text: "Hi [First name], this is [Practice name]. An opening came up tomorrow at [time]. Reply YES if you want it, or call [phone]. Reply STOP to opt out."
    },
    {
      id: "smsShortWindow",
      title: "Short-notice opening with a reply window (SMS)",
      text: "[Practice name]: we have a short-notice opening [day] at [time]. Reply YES in the next [minutes] if you want it, or call [phone]. Reply STOP to opt out."
    }
  ];

  var RUNBOOK = [
    "Front-Desk PTO / Out-of-Office Phone & Cancellation Runbook",
    "Practice: [Practice name]",
    "Person out: [Name], [dates]",
    "Covering person: [Name]",
    "Backup: [Name]",
    "",
    "Phones",
    "- [Covering person] answers the main line during open hours.",
    "- If the covering person is already on a call, [Backup] picks up, or the call follows [voicemail / answering path].",
    "- Check voicemail at [times]. Return calls the same day.",
    "- After hours: [after-hours path]. Emergencies go to [on-call number]. For a medical emergency, call 911.",
    "",
    "Confirmations",
    "- [Covering person] runs tomorrow's confirmation list by [time].",
    "- Unconfirmed visits stay on the schedule until the patient cancels or the office policy says otherwise.",
    "- Log every confirmation result in [PMS / list].",
    "",
    "Cancellations",
    "- Whoever takes a cancellation writes the day, time, chair, and whether it is under 24 hours.",
    "- Tell the patient the opening will be offered to the waitlist. Do not promise a named replacement patient.",
    "",
    "Waitlist",
    "- [Covering person] works the waitlist for each opening the same day.",
    "- Call or text only patients who opted in. Keep the message to the minimum necessary: first name, practice name, day and time, and how to reply. No treatment, tooth, diagnosis, or insurance detail.",
    "- Stop when the chair is filled or the waitlist for that slot is exhausted.",
    "- If the covering person cannot work the waitlist, [Backup] does it before close.",
    "",
    "End of day",
    "- [Covering person] notes unfilled chairs, messages left, and anything the returning person must finish."
  ].join("\n");

  var PRIVACY_NOTE = "Send waitlist texts only to patients who opted in to messages from the practice. Keep SMS to the minimum necessary: no treatment, tooth, diagnosis, insurance, or other clinical detail. A first name, the practice name, and a day and time are enough. Honor STOP and other opt-out replies. This page is an educational and operational estimate, not legal, financial, or HIPAA advice, and not a TCPA determination for your office.";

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

  function takeBool(v) {
    if (v === true || v === 1 || v === "1" || v === "true" || v === "on" || v === "yes") return true;
    return false;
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

  function incrementalFill(manualFillPct, autoFillPct) {
    var gap = autoFillPct - manualFillPct;
    return gap > 0 ? gap : 0;
  }

  function blendedValue(hygieneSharePct, hygieneValue, restorativeValue) {
    var hygieneShare = hygieneSharePct / 100;
    var restorativeShare = 1 - hygieneShare;
    return hygieneShare * hygieneValue + restorativeShare * restorativeValue;
  }

  function openingsFrom(weeklyAppointments, combinedPct, weeksPerMonth) {
    var weeklyOpenings = weeklyAppointments * (combinedPct / 100);
    var monthlyOpenings = weeklyOpenings * weeksPerMonth;
    return {
      weeklyOpenings: weeklyOpenings,
      monthlyOpenings: monthlyOpenings
    };
  }

  function lostFrom(monthlyOpenings, appointmentValue) {
    var monthly = monthlyOpenings * appointmentValue;
    return {
      monthly: monthly,
      annual: monthly * MONTHS_PER_YEAR
    };
  }

  function hoursFrom(monthlyOpenings, waitlistMinutes) {
    var monthly = monthlyOpenings * waitlistMinutes / 60;
    return {
      monthly: monthly,
      annual: monthly * MONTHS_PER_YEAR
    };
  }

  function recoverableFrom(monthlyOpenings, ratePct, appointmentValue) {
    var filled = monthlyOpenings * (ratePct / 100);
    var monthly = filled * appointmentValue;
    return {
      ratePct: ratePct,
      filled: filled,
      monthly: monthly,
      annual: monthly * MONTHS_PER_YEAR
    };
  }

  function calc(input) {
    input = input || {};

    var weekly = takeNonNeg(input.weeklyAppointments, "Weekly appointments");
    if (weekly.error) return weekly;
    var noShow = takePct(input.noShowPct, "No-show percent");
    if (noShow.error) return noShow;
    var shortNotice = takePct(input.shortNoticePct, "Short-notice cancellation percent");
    if (shortNotice.error) return shortNotice;
    var avgValue = takeNonNeg(input.avgValue, "Average appointment value");
    if (avgValue.error) return avgValue;
    var useMix = takeBool(input.useMix);
    var hygieneShare = takePct(
      input.hygieneSharePct == null ? DEFAULTS.hygieneSharePct : input.hygieneSharePct,
      "Hygiene share of appointments"
    );
    if (hygieneShare.error) return hygieneShare;
    var hygieneValue = takeNonNeg(
      input.hygieneValue == null ? DEFAULTS.hygieneValue : input.hygieneValue,
      "Hygiene appointment value"
    );
    if (hygieneValue.error) return hygieneValue;
    var restorativeValue = takeNonNeg(
      input.restorativeValue == null ? DEFAULTS.restorativeValue : input.restorativeValue,
      "Restorative appointment value"
    );
    if (restorativeValue.error) return restorativeValue;
    var minutes = takeNonNeg(input.waitlistMinutes, "Manual waitlist call minutes per opening");
    if (minutes.error) return minutes;
    var manualFill = takePct(input.manualFillPct, "Manual waitlist fill rate");
    if (manualFill.error) return manualFill;
    var wage = takeNonNeg(input.hourlyWage, "Front-desk hourly wage");
    if (wage.error) return wage;
    var autoFill = takePct(input.autoFillPct, "Automated SMS waitlist fill rate");
    if (autoFill.error) return autoFill;
    var weeks = takeNonNeg(
      input.weeksPerMonth == null ? DEFAULTS.weeksPerMonth : input.weeksPerMonth,
      "Weeks counted in a month"
    );
    if (weeks.error) return weeks;

    var rawCombinedPct = noShow.value + shortNotice.value;
    var combinedPct = clampPct(rawCombinedPct);
    var combinedCapped = rawCombinedPct > 100;
    var appointmentValue = useMix
      ? blendedValue(hygieneShare.value, hygieneValue.value, restorativeValue.value)
      : avgValue.value;

    var lowCombined = clampPct(combinedPct * (1 - RANGE));
    var highCombined = clampPct(combinedPct * (1 + RANGE));
    var highCombinedClamped = combinedPct * (1 + RANGE) > 100;

    var midOpen = openingsFrom(weekly.value, combinedPct, weeks.value);
    var lowOpen = openingsFrom(weekly.value, lowCombined, weeks.value);
    var highOpen = openingsFrom(weekly.value, highCombined, weeks.value);

    var midLost = lostFrom(midOpen.monthlyOpenings, appointmentValue);
    var lowLost = lostFrom(lowOpen.monthlyOpenings, appointmentValue);
    var highLost = lostFrom(highOpen.monthlyOpenings, appointmentValue);

    var midHours = hoursFrom(midOpen.monthlyOpenings, minutes.value);
    var lowHours = hoursFrom(midOpen.monthlyOpenings, minutes.value * (1 - RANGE));
    var highHours = hoursFrom(midOpen.monthlyOpenings, minutes.value * (1 + RANGE));
    var monthlyLabor = midHours.monthly * wage.value;
    var annualLabor = monthlyLabor * MONTHS_PER_YEAR;

    var gapFill = incrementalFill(manualFill.value, autoFill.value);
    var lowGap = clampPct(gapFill * (1 - RANGE));
    var highGap = clampPct(gapFill * (1 + RANGE));
    var highGapClamped = gapFill * (1 + RANGE) > 100;

    var midRec = recoverableFrom(midOpen.monthlyOpenings, gapFill, appointmentValue);
    var lowRec = recoverableFrom(midOpen.monthlyOpenings, lowGap, appointmentValue);
    var highRec = recoverableFrom(midOpen.monthlyOpenings, highGap, appointmentValue);

    var monthlyManualFilled = midOpen.monthlyOpenings * (manualFill.value / 100);
    var monthlyAutoFilled = midOpen.monthlyOpenings * (autoFill.value / 100);

    if (
      !isFinite(combinedPct) || !isFinite(appointmentValue) ||
      !isFinite(midOpen.monthlyOpenings) || !isFinite(midLost.monthly) ||
      !isFinite(lowLost.monthly) || !isFinite(highLost.monthly) ||
      !isFinite(midHours.monthly) || !isFinite(lowHours.monthly) || !isFinite(highHours.monthly) ||
      !isFinite(midRec.monthly) || !isFinite(lowRec.monthly) || !isFinite(highRec.monthly) ||
      !isFinite(monthlyLabor) || !isFinite(midLost.annual) || !isFinite(midRec.annual)
    ) {
      return { error: "That number is too large to calculate." };
    }

    var plain = [];
    plain.push(
      "No-show appointments per week = weekly appointments × no-show percent = " +
      fmtTrim(weekly.value) + " × " + fmtTrim(noShow.value) + "% = " +
      fmt2(weekly.value * (noShow.value / 100)) + "."
    );
    plain.push(
      "Short-notice cancellations per week = weekly appointments × short-notice cancellation percent = " +
      fmtTrim(weekly.value) + " × " + fmtTrim(shortNotice.value) + "% = " +
      fmt2(weekly.value * (shortNotice.value / 100)) +
      ". Short-notice here means under 24 hours."
    );
    if (combinedCapped) {
      plain.push(
        "No-show percent plus short-notice cancellation percent = " +
        fmtTrim(rawCombinedPct) + "%, which is above 100%. Combined empty-chair rate is stopped at 100%, so openings cannot exceed weekly appointments."
      );
    } else {
      plain.push(
        "Combined empty-chair rate = no-show percent + short-notice cancellation percent = " +
        fmtTrim(noShow.value) + "% + " + fmtTrim(shortNotice.value) + "% = " + fmtTrim(combinedPct) + "%."
      );
    }
    plain.push(
      "Empty chair openings per week = weekly appointments × combined empty-chair rate = " +
      fmtTrim(weekly.value) + " × " + fmtTrim(combinedPct) + "% = " + fmt2(midOpen.weeklyOpenings) + "."
    );
    plain.push(
      "Empty chair openings per month = openings per week × weeks counted in a month = " +
      fmt2(midOpen.weeklyOpenings) + " × " + fmtTrim(weeks.value) + " = " + fmt2(midOpen.monthlyOpenings) +
      ". 4.33, if that is the weeks figure still in the form, is 52 ÷ 12 rounded. It is not a measured appointment volume."
    );
    if (useMix) {
      plain.push(
        "Hygiene / restorative mix is on. Appointment value = hygiene share × hygiene value + restorative share × restorative value = " +
        fmtTrim(hygieneShare.value) + "% × " + money(hygieneValue.value) + " + " +
        fmtTrim(100 - hygieneShare.value) + "% × " + money(restorativeValue.value) + " = " +
        money(appointmentValue) + ". The single average appointment value is not used while the mix is on."
      );
    } else {
      plain.push(
        "Appointment value = the average appointment value entered = " + money(appointmentValue) +
        ". The optional hygiene / restorative mix is off."
      );
    }
    plain.push(
      "Monthly lost chair revenue from no-shows and short-notice cancellations = openings per month × appointment value = " +
      fmt2(midOpen.monthlyOpenings) + " × " + money(appointmentValue) + " = " + money(midLost.monthly) + "."
    );
    plain.push(
      "Annual lost chair revenue = monthly × 12 = " + money(midLost.annual) +
      ". That is this month times 12, not a forecast."
    );
    plain.push(
      "Low and high for lost chair revenue move only the combined empty-chair rate, 25% down and 25% up" +
      (highCombinedClamped ? ", with the high rate stopped at 100%" : "") +
      ". Low combined rate = " + fmtTrim(lowCombined) + "%. High combined rate = " + fmtTrim(highCombined) +
      "%. Low monthly lost = " + money(lowLost.monthly) + ". High monthly lost = " + money(highLost.monthly) +
      ". Appointment value and weeks stay as entered. This is a plain range, not a statistical confidence interval."
    );
    plain.push(
      "Monthly staff callback hours on the manual waitlist = openings per month × manual waitlist call minutes per opening ÷ 60 = " +
      fmt2(midOpen.monthlyOpenings) + " × " + fmtTrim(minutes.value) + " ÷ 60 = " + fmt2(midHours.monthly) +
      ". This counts one waitlist attempt block for each opening. It does not add extra calls after a fill."
    );
    plain.push(
      "Annual staff callback hours = monthly hours × 12 = " + fmt2(midHours.annual) + "."
    );
    plain.push(
      "Low and high for staff callback hours move only the minutes per opening, 25% down and 25% up. Low monthly hours = " +
      fmt2(lowHours.monthly) + ". High monthly hours = " + fmt2(highHours.monthly) + "."
    );
    plain.push(
      "Monthly manual waitlist labor cost = monthly callback hours × front-desk hourly wage = " +
      fmt2(midHours.monthly) + " × " + money(wage.value) + " = " + money(monthlyLabor) +
      ". Annual labor cost = monthly × 12 = " + money(annualLabor) +
      ". This is wage only. Payroll burden is not added."
    );
    plain.push(
      "Incremental fill rate = automated SMS waitlist fill rate − manual waitlist fill rate, and not below 0 = " +
      fmtTrim(autoFill.value) + "% − " + fmtTrim(manualFill.value) + "% = " + fmtTrim(gapFill) + "%."
    );
    if (autoFill.value < manualFill.value) {
      plain.push(
        "The automated fill rate is below the manual fill rate, so the incremental fill rate is 0. This page does not count a negative recovery."
      );
    } else if (autoFill.value === manualFill.value) {
      plain.push(
        "The automated fill rate equals the manual fill rate, so the incremental fill rate is 0. Recoverable revenue from raising the fill rate is 0 on these numbers."
      );
    }
    plain.push(
      "Openings filled at the manual rate = openings per month × manual fill rate = " +
      fmt2(midOpen.monthlyOpenings) + " × " + fmtTrim(manualFill.value) + "% = " + fmt2(monthlyManualFilled) + "."
    );
    plain.push(
      "Openings filled at the automated rate = openings per month × automated fill rate = " +
      fmt2(midOpen.monthlyOpenings) + " × " + fmtTrim(autoFill.value) + "% = " + fmt2(monthlyAutoFilled) + "."
    );
    plain.push(
      "Incremental filled openings = openings per month × incremental fill rate = " +
      fmt2(midOpen.monthlyOpenings) + " × " + fmtTrim(gapFill) + "% = " + fmt2(midRec.filled) + "."
    );
    plain.push(
      "Monthly recoverable revenue if the waitlist fill rate rises from the manual rate to the automated rate = incremental filled openings × appointment value = " +
      fmt2(midRec.filled) + " × " + money(appointmentValue) + " = " + money(midRec.monthly) + "."
    );
    plain.push(
      "Annual recoverable revenue = monthly recoverable × 12 = " + money(midRec.annual) +
      ". That assumes a similar opening count each month. It is this month times 12, not a forecast."
    );
    plain.push(
      "Low and high for recoverable revenue move only the incremental fill rate, 25% down and 25% up" +
      (highGapClamped ? ", with the high rate stopped at 100%" : "") +
      ". Low incremental fill rate = " + fmtTrim(lowGap) + "%. High incremental fill rate = " + fmtTrim(highGap) +
      "%. Low monthly recoverable = " + money(lowRec.monthly) + ". High monthly recoverable = " +
      money(highRec.monthly) + ". Opening counts and appointment value stay as entered."
    );
    plain.push(
      "Lost chair revenue is the value of the empty openings before any waitlist fill. Recoverable revenue is only the extra fill from raising the rate. A filled opening is not cash until the replacement patient books and keeps the visit."
    );
    plain.push(
      "Every figure is a number you entered, or an example assumption still in the form. None of them is a published average, an industry no-show rate, or a study."
    );

    var sentence;
    if (weekly.value === 0 || combinedPct === 0) {
      if (gapFill === 0) {
        sentence = "No weekly appointments or no empty-chair rate are entered, so lost chair revenue, waitlist hours, and recoverable revenue are 0 on these numbers.";
      } else {
        sentence = "No empty chair openings are counted, so lost chair revenue and recoverable waitlist revenue are 0 on these numbers.";
      }
    } else if (gapFill === 0) {
      sentence = "No-shows and short-notice cancellations leave " + money(midLost.monthly) +
        " of chair revenue a month (" + money(lowLost.monthly) + " to " + money(highLost.monthly) +
        "). The automated fill rate is not above the manual rate, so incremental recoverable waitlist revenue is 0.";
    } else {
      sentence = "No-shows and short-notice cancellations leave " + money(midLost.monthly) +
        " of chair revenue a month (" + money(lowLost.monthly) + " to " + money(highLost.monthly) +
        "). Raising the waitlist fill rate from " + fmtTrim(manualFill.value) + "% to " +
        fmtTrim(autoFill.value) + "% is " + money(midRec.monthly) + " recoverable this month (" +
        money(lowRec.monthly) + " to " + money(highRec.monthly) + ").";
    }

    var lines = [];
    lines.push("Dental No-Show & Cancellation Waitlist Calculator");
    lines.push(sentence);
    lines.push("");
    lines.push("Weekly appointments: " + fmtTrim(weekly.value));
    lines.push("No-show percent: " + fmtTrim(noShow.value) + "%");
    lines.push("Short-notice cancellation percent: " + fmtTrim(shortNotice.value) + "%");
    lines.push("Combined empty-chair rate: " + fmtTrim(combinedPct) + "%" + (combinedCapped ? " (stopped at 100%)" : ""));
    lines.push("Empty chair openings per week: " + fmt2(midOpen.weeklyOpenings));
    lines.push("Empty chair openings per month: " + fmt2(midOpen.monthlyOpenings));
    lines.push("Appointment value used: " + money(appointmentValue) + (useMix ? " (hygiene / restorative mix)" : ""));
    lines.push("Monthly lost chair revenue: " + money(midLost.monthly) + " (" + money(lowLost.monthly) + " to " + money(highLost.monthly) + ")");
    lines.push("Annual lost chair revenue: " + money(midLost.annual) + " (" + money(lowLost.annual) + " to " + money(highLost.annual) + ")");
    lines.push("");
    lines.push("Manual waitlist call minutes per opening: " + fmtTrim(minutes.value));
    lines.push("Monthly staff callback hours: " + fmt2(midHours.monthly) + " (" + fmt2(lowHours.monthly) + " to " + fmt2(highHours.monthly) + ")");
    lines.push("Annual staff callback hours: " + fmt2(midHours.annual) + " (" + fmt2(lowHours.annual) + " to " + fmt2(highHours.annual) + ")");
    lines.push("Front-desk hourly wage: " + money(wage.value));
    lines.push("Monthly manual waitlist labor cost: " + money(monthlyLabor));
    lines.push("Annual manual waitlist labor cost: " + money(annualLabor));
    lines.push("");
    lines.push("Manual waitlist fill rate: " + fmtTrim(manualFill.value) + "%");
    lines.push("Automated SMS waitlist fill rate: " + fmtTrim(autoFill.value) + "%");
    lines.push("Incremental fill rate: " + fmtTrim(gapFill) + "%");
    lines.push("Incremental filled openings per month: " + fmt2(midRec.filled) + " (" + fmt2(lowRec.filled) + " to " + fmt2(highRec.filled) + ")");
    lines.push("Monthly recoverable revenue: " + money(midRec.monthly) + " (" + money(lowRec.monthly) + " to " + money(highRec.monthly) + ")");
    lines.push("Annual recoverable revenue: " + money(midRec.annual) + " (" + money(lowRec.annual) + " to " + money(highRec.annual) + ")");
    lines.push("");
    lines.push(RUNBOOK);
    lines.push("");
    lines.push("Short-notice chair-fill SMS templates:");
    for (var i = 0; i < SCRIPTS.length; i++) {
      lines.push(SCRIPTS[i].title);
      lines.push(SCRIPTS[i].text);
      lines.push("");
    }
    lines.push(PRIVACY_NOTE);
    lines.push("Educational estimate only. Not legal, financial, or HIPAA advice. Numbers are user-entered estimates.");
    lines.push("Nothing was stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-noshow-waitlist-calc/");

    return {
      error: "",
      weeklyAppointments: weekly.value,
      noShowPct: noShow.value,
      shortNoticePct: shortNotice.value,
      avgValue: avgValue.value,
      useMix: useMix,
      hygieneSharePct: hygieneShare.value,
      hygieneValue: hygieneValue.value,
      restorativeValue: restorativeValue.value,
      waitlistMinutes: minutes.value,
      manualFillPct: manualFill.value,
      hourlyWage: wage.value,
      autoFillPct: autoFill.value,
      weeksPerMonth: weeks.value,
      rawCombinedPct: rawCombinedPct,
      combinedPct: combinedPct,
      combinedCapped: combinedCapped,
      appointmentValue: appointmentValue,
      weeklyOpenings: midOpen.weeklyOpenings,
      monthlyOpenings: midOpen.monthlyOpenings,
      lowMonthlyOpenings: lowOpen.monthlyOpenings,
      highMonthlyOpenings: highOpen.monthlyOpenings,
      monthlyLost: midLost.monthly,
      lowMonthlyLost: lowLost.monthly,
      highMonthlyLost: highLost.monthly,
      annualLost: midLost.annual,
      lowAnnualLost: lowLost.annual,
      highAnnualLost: highLost.annual,
      monthlyHours: midHours.monthly,
      lowMonthlyHours: lowHours.monthly,
      highMonthlyHours: highHours.monthly,
      annualHours: midHours.annual,
      lowAnnualHours: lowHours.annual,
      highAnnualHours: highHours.annual,
      monthlyLabor: monthlyLabor,
      annualLabor: annualLabor,
      incrementalFillPct: gapFill,
      lowIncrementalFillPct: lowGap,
      highIncrementalFillPct: highGap,
      highGapClamped: highGapClamped,
      highCombinedClamped: highCombinedClamped,
      monthlyManualFilled: monthlyManualFilled,
      monthlyAutoFilled: monthlyAutoFilled,
      incrementalFilled: midRec.filled,
      lowIncrementalFilled: lowRec.filled,
      highIncrementalFilled: highRec.filled,
      monthlyRecoverable: midRec.monthly,
      lowMonthlyRecoverable: lowRec.monthly,
      highMonthlyRecoverable: highRec.monthly,
      annualRecoverable: midRec.annual,
      lowAnnualRecoverable: lowRec.annual,
      highAnnualRecoverable: highRec.annual,
      sentence: sentence,
      plain: plain,
      scripts: SCRIPTS,
      runbook: RUNBOOK,
      privacyNote: PRIVACY_NOTE,
      summary: lines.join("\n")
    };
  }

  var api = {
    RANGE: RANGE,
    MONTHS_PER_YEAR: MONTHS_PER_YEAR,
    DEFAULTS: DEFAULTS,
    SCRIPTS: SCRIPTS,
    RUNBOOK: RUNBOOK,
    PRIVACY_NOTE: PRIVACY_NOTE,
    incrementalFill: incrementalFill,
    blendedValue: blendedValue,
    clampPct: clampPct,
    calc: calc,
    money: money,
    cents: cents,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DNWC = api;
})(this);
