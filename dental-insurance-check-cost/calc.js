/* Dental insurance verification time and denial-cost calculator.
   Pure arithmetic on the caller's own numbers. Runs in the browser.
   Nothing is sent or stored. Defaults are editable example assumptions,
   not a survey, not a payer statistic, and not a clinic benchmark. */
(function (root) {
  var RANGE = 0.25;
  var MONTHS_PER_YEAR = 12;

  var DEFAULTS = {
    minuteMode: "split",
    dailyPatients: 20,
    daysPerMonth: 20,
    needsCheckPct: 80,
    portalSharePct: 70,
    portalMinutes: 8,
    phoneMinutes: 20,
    averageMinutes: 12,
    hourlyWage: 22,
    burdenPct: 25,
    monthlyDenials: 8,
    reworkMinutes: 25,
    toolMonthlyCost: 150,
    timeSavedPct: 50
  };

  var WORKFLOW = [
    {
      id: "portal",
      title: "Portal batch check",
      summary: "Staff open each payer portal for the next day's insured patients and write the result on the chart.",
      steps: [
        "Print or export tomorrow's schedule and mark who still needs an eligibility or benefits check.",
        "Open each payer portal. Record active coverage, remaining benefits, frequency limits, waiting periods, and the deductible still open.",
        "Flag any patient whose portal result is incomplete, inactive, or does not match the plan on file.",
        "Write the result on the chart or in the practice software before the patient arrives.",
        "Keep a list of payers whose portal did not answer, so those patients move to a phone follow-up."
      ]
    },
    {
      id: "edi",
      title: "PMS clearinghouse / EDI 270-271 auto-check",
      summary: "The practice software or clearinghouse sends a 270 eligibility request and stores the 271 response.",
      steps: [
        "Confirm the practice software or clearinghouse can send a 270 and receive a 271 for the payers you bill.",
        "Batch the next day's insured patients. Do not re-key a patient the batch already checked unless the 271 is incomplete.",
        "Review 271 responses that come back inactive, terminated, not found, or missing benefits.",
        "Keep a list of payers that do not return a usable 271. Those patients still need a portal or phone check.",
        "A 271 is an eligibility response, not a guarantee of payment. Benefits still have to be read before treatment is quoted."
      ]
    },
    {
      id: "phone",
      title: "AI / staff phone follow-up for breakdowns and non-EDI payers",
      summary: "A person, or a supervised follow-up, calls when the portal or the 271 did not answer, or when the payer is not on EDI.",
      steps: [
        "Call, or assign a supervised follow-up, for every breakdown the portal or the 271 left open.",
        "Use a phone check for non-EDI payers, plans that need a live benefits breakdown, and coordination of benefits.",
        "Ask for the same facts every time: active coverage, remaining benefits, frequency, waiting periods, deductible, and the name of the person who answered.",
        "Write the result back to the chart before the visit. A phone note that never reaches the chart is unfinished work.",
        "A phone follow-up covers what EDI did not answer. It does not replace a 271 when the payer already supports EDI."
      ]
    }
  ];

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

  function normalizeMode(v) {
    var s = v == null ? "" : String(v).trim().toLowerCase();
    if (s === "average" || s === "avg") return "average";
    return "split";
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

  function loadedHourly(wage, burdenPct) {
    return wage * (1 + burdenPct / 100);
  }

  function minutesPerCheck(mode, portalSharePct, portalMinutes, phoneMinutes, averageMinutes) {
    if (mode === "average") return averageMinutes;
    var portalShare = portalSharePct / 100;
    return portalShare * portalMinutes + (1 - portalShare) * phoneMinutes;
  }

  function hoursFrom(verifications, minutesEach, denials, reworkMinutes) {
    var verificationHours = verifications * minutesEach / 60;
    var reworkHours = denials * reworkMinutes / 60;
    return {
      verificationHours: verificationHours,
      reworkHours: reworkHours,
      totalHours: verificationHours + reworkHours
    };
  }

  function costsFrom(hours, hourly) {
    var verificationCost = hours.verificationHours * hourly;
    var reworkCost = hours.reworkHours * hourly;
    return {
      verificationCost: verificationCost,
      reworkCost: reworkCost,
      totalCost: verificationCost + reworkCost
    };
  }

  function scaleMinutes(value, factor) {
    return value * factor;
  }

  function calc(input) {
    input = input || {};
    var mode = normalizeMode(input.minuteMode == null ? DEFAULTS.minuteMode : input.minuteMode);

    var daily = takeNonNeg(input.dailyPatients, "Daily scheduled patients");
    if (daily.error) return daily;
    var days = takeNonNeg(input.daysPerMonth, "Clinic operating days per month");
    if (days.error) return days;
    var needs = takePct(input.needsCheckPct, "Percent of scheduled patients needing verification");
    if (needs.error) return needs;
    var wage = takeNonNeg(input.hourlyWage, "Front-desk hourly wage");
    if (wage.error) return wage;
    var burden = takeNonNeg(input.burdenPct, "Payroll burden");
    if (burden.error) return burden;
    var denials = takeNonNeg(input.monthlyDenials, "Monthly insurance-eligibility denials");
    if (denials.error) return denials;
    var rework = takeNonNeg(input.reworkMinutes, "Staff rework minutes per denial");
    if (rework.error) return rework;
    var tool = takeNonNeg(input.toolMonthlyCost, "Candidate automation monthly cost");
    if (tool.error) return tool;
    var saved = takePct(input.timeSavedPct, "Time-saved percent");
    if (saved.error) return saved;

    var portalShare, portalMinutes, phoneMinutes, averageMinutes;
    if (mode === "split") {
      var share = takePct(input.portalSharePct, "Portal share of verifications");
      if (share.error) return share;
      var pMin = takeNonNeg(input.portalMinutes, "Portal lookup minutes");
      if (pMin.error) return pMin;
      var phMin = takeNonNeg(input.phoneMinutes, "Payer phone-call minutes");
      if (phMin.error) return phMin;
      portalShare = share.value;
      portalMinutes = pMin.value;
      phoneMinutes = phMin.value;
      averageMinutes = null;
    } else {
      var avg = takeNonNeg(input.averageMinutes, "Average manual minutes per verification");
      if (avg.error) return avg;
      portalShare = null;
      portalMinutes = null;
      phoneMinutes = null;
      averageMinutes = avg.value;
    }

    var monthlyScheduled = daily.value * days.value;
    var monthlyVerifications = monthlyScheduled * (needs.value / 100);
    var perCheck = minutesPerCheck(mode, portalShare || 0, portalMinutes || 0, phoneMinutes || 0, averageMinutes || 0);
    var hourly = loadedHourly(wage.value, burden.value);

    var midHours = hoursFrom(monthlyVerifications, perCheck, denials.value, rework.value);
    var lowHours = hoursFrom(
      monthlyVerifications,
      scaleMinutes(perCheck, 1 - RANGE),
      denials.value,
      scaleMinutes(rework.value, 1 - RANGE)
    );
    var highHours = hoursFrom(
      monthlyVerifications,
      scaleMinutes(perCheck, 1 + RANGE),
      denials.value,
      scaleMinutes(rework.value, 1 + RANGE)
    );
    var midCost = costsFrom(midHours, hourly);
    var lowCost = costsFrom(lowHours, hourly);
    var highCost = costsFrom(highHours, hourly);

    if (
      !isFinite(monthlyScheduled) || !isFinite(monthlyVerifications) || !isFinite(perCheck) ||
      !isFinite(hourly) || !isFinite(midHours.totalHours) || !isFinite(midCost.totalCost) ||
      !isFinite(lowCost.totalCost) || !isFinite(highCost.totalCost)
    ) {
      return { error: "That number is too large to calculate." };
    }

    var laborSaved = midCost.totalCost * (saved.value / 100);
    var netMonthly = laborSaved - tool.value;
    var breakEvenToolCost = laborSaved;
    var breakEvenTimeSavedPct = null;
    var canBreakEven = false;
    var paysBack = false;
    var breakEvenNote = "";
    if (midCost.totalCost === 0 && tool.value === 0) {
      breakEvenTimeSavedPct = 0;
      canBreakEven = true;
      paysBack = true;
      breakEvenNote = "On these numbers there is no labor cost and no tool cost, so break-even is already met.";
    } else if (midCost.totalCost === 0) {
      breakEvenTimeSavedPct = null;
      canBreakEven = false;
      paysBack = false;
      breakEvenNote = "Labor cost is 0, so a paid tool cannot pay back from time saved on these numbers. Nothing is divided by zero.";
    } else {
      breakEvenTimeSavedPct = (tool.value / midCost.totalCost) * 100;
      canBreakEven = breakEvenTimeSavedPct <= 100;
      paysBack = netMonthly >= 0;
      if (tool.value === 0) {
        breakEvenNote = "The tool cost is 0, so any time saved is already a payback on these numbers. Time saved still has to be real hours.";
      } else if (!canBreakEven) {
        breakEvenNote = "Even saving 100% of this labor would not cover the tool cost. Break-even would need a time-saved share above 100%, which this page will not treat as possible.";
      } else if (!paysBack) {
        breakEvenNote = "The entered time-saved share is below the break-even of " + fmtTrim(breakEvenTimeSavedPct) + "%. At " + fmtTrim(saved.value) + "%, labor saved is " + money(laborSaved) + ", which is less than the tool cost of " + money(tool.value) + ".";
      } else {
        breakEvenNote = "The tool pays back when the time-saved share is at least " + fmtTrim(breakEvenTimeSavedPct) + "% of the monthly labor cost, or when the monthly tool cost is at most " + money(breakEvenToolCost) + " at the " + fmtTrim(saved.value) + "% time-saved share you entered.";
      }
    }

    var annualHours = midHours.totalHours * MONTHS_PER_YEAR;
    var annualCost = midCost.totalCost * MONTHS_PER_YEAR;
    var lowAnnualHours = lowHours.totalHours * MONTHS_PER_YEAR;
    var highAnnualHours = highHours.totalHours * MONTHS_PER_YEAR;
    var lowAnnualCost = lowCost.totalCost * MONTHS_PER_YEAR;
    var highAnnualCost = highCost.totalCost * MONTHS_PER_YEAR;

    var plain = [];
    plain.push(
      "Monthly scheduled patients = daily scheduled patients × clinic operating days per month = " +
      fmtTrim(daily.value) + " × " + fmtTrim(days.value) + " = " + fmtTrim(monthlyScheduled) + "."
    );
    plain.push(
      "Monthly verifications = monthly scheduled patients × the share needing a check = " +
      fmtTrim(monthlyScheduled) + " × " + fmtTrim(needs.value) + "% = " + fmtTrim(monthlyVerifications) + "."
    );
    if (mode === "split") {
      plain.push(
        "Minutes per verification = portal share × portal minutes + phone share × phone minutes = " +
        fmtTrim(portalShare) + "% × " + fmtTrim(portalMinutes) + " + " + fmtTrim(100 - portalShare) +
        "% × " + fmtTrim(phoneMinutes) + " = " + fmtTrim(perCheck) + " minutes."
      );
    } else {
      plain.push(
        "Minutes per verification = the average you entered = " + fmtTrim(averageMinutes) +
        " minutes. The portal and phone split is not used in this mode."
      );
    }
    plain.push(
      "Monthly verification hours = monthly verifications × minutes per verification ÷ 60 = " +
      fmtTrim(monthlyVerifications) + " × " + fmtTrim(perCheck) + " ÷ 60 = " + fmt2(midHours.verificationHours) + "."
    );
    plain.push(
      "Monthly denial-rework hours = monthly denials × rework minutes ÷ 60 = " +
      fmtTrim(denials.value) + " × " + fmtTrim(rework.value) + " ÷ 60 = " + fmt2(midHours.reworkHours) + "."
    );
    plain.push(
      "Monthly front-desk hours = verification hours + denial-rework hours = " +
      fmt2(midHours.verificationHours) + " + " + fmt2(midHours.reworkHours) + " = " + fmt2(midHours.totalHours) + "."
    );
    plain.push(
      "Loaded hourly cost = wage × (1 + payroll burden ÷ 100) = " + money(wage.value) + " × (1 + " +
      fmtTrim(burden.value) + "%) = " + money(hourly) + ". The burden percent is a number you entered, or an example assumption still in the form."
    );
    plain.push(
      "Monthly verification labor = verification hours × loaded hourly cost = " +
      fmt2(midHours.verificationHours) + " × " + money(hourly) + " = " + money(midCost.verificationCost) + "."
    );
    plain.push(
      "Monthly denial-rework cost = rework hours × loaded hourly cost = " +
      fmt2(midHours.reworkHours) + " × " + money(hourly) + " = " + money(midCost.reworkCost) + "."
    );
    plain.push(
      "Monthly labor cost = verification labor + denial-rework cost = " +
      money(midCost.verificationCost) + " + " + money(midCost.reworkCost) + " = " + money(midCost.totalCost) + "."
    );
    plain.push(
      "Annual figures are the monthly figures × 12. That is this month times 12, not a forecast. Annual hours = " +
      fmt2(annualHours) + ". Annual labor cost = " + money(annualCost) + "."
    );
    plain.push(
      "Low and high move only the minute figures, 25% down and 25% up. Verification minutes and rework minutes both move. Patient counts, denial counts, wage, and burden stay as entered. Low monthly cost = " +
      money(lowCost.totalCost) + ". High monthly cost = " + money(highCost.totalCost) +
      ". This is a plain range, not a statistical confidence interval."
    );
    plain.push(
      "Labor saved at the time-saved share = monthly labor cost × time-saved % = " +
      money(midCost.totalCost) + " × " + fmtTrim(saved.value) + "% = " + money(laborSaved) + "."
    );
    plain.push(
      "Break-even monthly tool cost at that time-saved share = labor saved = " + money(breakEvenToolCost) +
      ". Net monthly = labor saved − tool cost = " + money(laborSaved) + " − " + money(tool.value) +
      " = " + money(netMonthly) + "."
    );
    if (breakEvenTimeSavedPct == null) {
      plain.push(breakEvenNote);
    } else {
      plain.push(
        "Break-even time-saved % = tool monthly cost ÷ monthly labor cost × 100 = " +
        money(tool.value) + " ÷ " + money(midCost.totalCost) + " × 100 = " + fmtTrim(breakEvenTimeSavedPct) +
        "%. " + breakEvenNote
      );
    }
    plain.push(
      "A lower hour count is not money saved unless those hours are actually reduced or redeployed. Paying the same schedule and adding a tool bill does not create the lower number in the bank account."
    );
    plain.push(
      "Every figure is a number you entered, or an example assumption still in the form. None of them is a published average, a payer statistic, or a study."
    );

    var sentence;
    if (needs.value === 0 && denials.value === 0) {
      sentence = "No verifications and no denials are entered, so monthly hours and labor cost are 0 on these numbers.";
    } else if (needs.value === 0) {
      sentence = "No scheduled patients need a verification on these numbers. Denial rework is still counted: " +
        fmt2(midHours.reworkHours) + " hours and " + money(midCost.reworkCost) + " a month.";
    } else if (denials.value === 0) {
      sentence = "Manual verification is " + fmt2(midHours.verificationHours) + " hours and " +
        money(midCost.verificationCost) + " a month. No denials are entered, so rework is 0.";
    } else {
      sentence = "Manual verification plus denial rework is " + fmt2(midHours.totalHours) +
        " front-desk hours and " + money(midCost.totalCost) + " a month on these numbers.";
    }

    var lines = [];
    lines.push("Dental Insurance Verification Time & Denial-Cost Calculator");
    lines.push(sentence);
    lines.push("");
    lines.push("Monthly scheduled patients: " + fmtTrim(monthlyScheduled));
    lines.push("Monthly verifications: " + fmtTrim(monthlyVerifications));
    lines.push("Minutes per verification: " + fmtTrim(perCheck));
    lines.push("Monthly verification hours: " + fmt2(midHours.verificationHours));
    lines.push("Monthly denial-rework hours: " + fmt2(midHours.reworkHours));
    lines.push("Monthly front-desk hours: " + fmt2(midHours.totalHours) + " (" + fmt2(lowHours.totalHours) + " to " + fmt2(highHours.totalHours) + ")");
    lines.push("Annual front-desk hours: " + fmt2(annualHours) + " (" + fmt2(lowAnnualHours) + " to " + fmt2(highAnnualHours) + ")");
    lines.push("Loaded hourly cost: " + money(hourly));
    lines.push("Monthly verification labor: " + money(midCost.verificationCost));
    lines.push("Monthly denial-rework cost: " + money(midCost.reworkCost));
    lines.push("Monthly labor cost: " + money(midCost.totalCost) + " (" + money(lowCost.totalCost) + " to " + money(highCost.totalCost) + ")");
    lines.push("Annual labor cost: " + money(annualCost) + " (" + money(lowAnnualCost) + " to " + money(highAnnualCost) + ")");
    lines.push("");
    lines.push("Time-saved share entered: " + fmtTrim(saved.value) + "%");
    lines.push("Labor saved at that share: " + money(laborSaved));
    lines.push("Candidate tool monthly cost: " + money(tool.value));
    lines.push("Break-even monthly tool cost: " + money(breakEvenToolCost));
    if (breakEvenTimeSavedPct == null) {
      lines.push("Break-even time-saved %: not a number (labor cost is 0)");
    } else {
      lines.push("Break-even time-saved %: " + fmtTrim(breakEvenTimeSavedPct) + "%");
    }
    lines.push("Net monthly at the entered tool cost: " + money(netMonthly));
    lines.push(breakEvenNote);
    lines.push("");
    lines.push("3-tier verification workflow:");
    for (var w = 0; w < WORKFLOW.length; w++) {
      var tier = WORKFLOW[w];
      lines.push((w + 1) + ". " + tier.title + " — " + tier.summary);
      for (var s = 0; s < tier.steps.length; s++) {
        lines.push("   - " + tier.steps[s]);
      }
    }
    lines.push("");
    lines.push("Savings only exist if hours are actually reduced or redeployed.");
    lines.push("Educational estimate only. Not billing, legal, or HIPAA compliance advice. Numbers are user-entered estimates.");
    lines.push("Nothing was stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-insurance-check-cost/");

    return {
      error: "",
      minuteMode: mode,
      dailyPatients: daily.value,
      daysPerMonth: days.value,
      needsCheckPct: needs.value,
      portalSharePct: portalShare,
      portalMinutes: portalMinutes,
      phoneMinutes: phoneMinutes,
      averageMinutes: averageMinutes,
      hourlyWage: wage.value,
      burdenPct: burden.value,
      monthlyDenials: denials.value,
      reworkMinutes: rework.value,
      toolMonthlyCost: tool.value,
      timeSavedPct: saved.value,
      monthlyScheduled: monthlyScheduled,
      monthlyVerifications: monthlyVerifications,
      minutesPerCheck: perCheck,
      loadedHourly: hourly,
      verificationHours: midHours.verificationHours,
      reworkHours: midHours.reworkHours,
      totalHours: midHours.totalHours,
      lowHours: lowHours.totalHours,
      highHours: highHours.totalHours,
      lowVerificationHours: lowHours.verificationHours,
      highVerificationHours: highHours.verificationHours,
      lowReworkHours: lowHours.reworkHours,
      highReworkHours: highHours.reworkHours,
      verificationCost: midCost.verificationCost,
      reworkCost: midCost.reworkCost,
      totalCost: midCost.totalCost,
      lowCost: lowCost.totalCost,
      highCost: highCost.totalCost,
      lowVerificationCost: lowCost.verificationCost,
      highVerificationCost: highCost.verificationCost,
      lowReworkCost: lowCost.reworkCost,
      highReworkCost: highCost.reworkCost,
      annualHours: annualHours,
      annualCost: annualCost,
      lowAnnualHours: lowAnnualHours,
      highAnnualHours: highAnnualHours,
      lowAnnualCost: lowAnnualCost,
      highAnnualCost: highAnnualCost,
      laborSaved: laborSaved,
      netMonthly: netMonthly,
      breakEvenToolCost: breakEvenToolCost,
      breakEvenTimeSavedPct: breakEvenTimeSavedPct,
      canBreakEven: canBreakEven,
      paysBack: paysBack,
      breakEvenNote: breakEvenNote,
      sentence: sentence,
      plain: plain,
      workflow: WORKFLOW,
      summary: lines.join("\n")
    };
  }

  var api = {
    RANGE: RANGE,
    MONTHS_PER_YEAR: MONTHS_PER_YEAR,
    DEFAULTS: DEFAULTS,
    WORKFLOW: WORKFLOW,
    normalizeMode: normalizeMode,
    loadedHourly: loadedHourly,
    minutesPerCheck: minutesPerCheck,
    calc: calc,
    money: money,
    cents: cents,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DICC = api;
})(this);
