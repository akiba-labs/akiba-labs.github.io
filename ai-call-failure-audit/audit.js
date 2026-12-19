/* AI receptionist call-log failure audit.
   Pure arithmetic on the numbers a clinic types from its own call log.
   Runs in the browser. Nothing is sent or stored.
   Defaults are a sample clinic log, not a vendor benchmark or a survey. */
(function (root) {
  var WEEKS_PER_MONTH = 4.33;

  var SAMPLE = {
    period: "week",
    totalCalls: 80,
    greetingHangups: 12,
    midCallDropoffs: 6,
    askedForHuman: 10,
    unbookedMessages: 18,
    newPatients: 8,
    existingPatients: 22,
    monthlyFee: 300,
    callbackMinutes: 8,
    hourlyRate: 22
  };

  var MODES = [
    {
      id: "greeting",
      label: "Greeting Hang-Up",
      field: "greetingHangups",
      cause: "Callers hung up during the intro. The greeting is taking too long, or it does not say in the first sentence that they can book or ask for a person. They leave before the task starts."
    },
    {
      id: "dropoff",
      label: "Mid-Call Drop-Off / Latency",
      field: "midCallDropoffs",
      cause: "Calls went silent or dropped after the greeting. Dead air, a slow reply, or a pause while the system waits makes the caller think the line died. The visit is not booked, and the call does not become a message."
    },
    {
      id: "transfer",
      label: "Missing Live Transfer",
      field: "askedForHuman",
      cause: "Callers asked for a person and were not transferred. With no live hand-off, the request ends as a hang-up or a message. The desk never gets the call while the patient is still on the line."
    },
    {
      id: "message",
      label: "Message-Only Loop / No PMS Write-Back",
      field: "unbookedMessages",
      cause: "The AI took a message instead of writing the appointment into the practice software. Staff still have to call those people back. A message is not a booking until someone at the desk finishes it."
    }
  ];

  var FIXES = [
    "Time the greeting. Keep it to one short sentence that names the practice and says the caller can book or ask for a person.",
    "Remove dead air. If a reply will take more than a moment, say that the line is still open. A silent pause is what callers treat as a dropped call.",
    "Offer a live transfer when the caller asks for a person, to the front desk during hours and to the on-call number after hours.",
    "Write the appointment into the practice software. A message that staff must call back is unfinished work, not a completed booking.",
    "Recount the same four buckets from the call log next week. Count a call as done only when the visit is on the book."
  ];

  var COMPARE = [
    {
      topic: "Who answers",
      voicemail: "A recording, after the rings.",
      human: "A person.",
      ai: "The AI, on the first rings."
    },
    {
      topic: "Booking",
      voicemail: "No. Someone calls back.",
      human: "Only if that script books the visit.",
      ai: "The visit is written into the practice software."
    },
    {
      topic: "Caller asks for a person",
      voicemail: "No transfer.",
      human: "The person is already on the line.",
      ai: "Live transfer to the desk or the on-call number."
    },
    {
      topic: "Staff work after the call",
      voicemail: "Every message is a callback.",
      human: "A callback only when the visit was not booked.",
      ai: "A callback only for a message. A written booking is already done."
    },
    {
      topic: "What counts as done",
      voicemail: "A message left.",
      human: "A booking, or a message, depending on the script.",
      ai: "A booking written into the practice software."
    }
  ];

  var NONE = {
    id: "none",
    label: "No failure mode in the four buckets",
    cause: "None of the four failure buckets has a count above zero in this sample. The completion rate still uses bookings divided by total calls.",
    count: 0
  };

  function clampNonNeg(v) {
    var n;
    if (typeof v === "number") n = v;
    else if (v == null) n = 0;
    else {
      var s = String(v).trim();
      if (s === "") n = 0;
      else n = Number(s);
    }
    if (!isFinite(n) || n < 0) return 0;
    return n;
  }

  function normalizePeriod(v) {
    var s = v == null ? "" : String(v).trim().toLowerCase();
    if (s === "month" || s === "monthly" || s === "m") return "month";
    return "week";
  }

  function multiplierFor(period) {
    return period === "month" ? 1 : WEEKS_PER_MONTH;
  }

  function fmtTrim(n) {
    if (n == null || !isFinite(n)) return "—";
    var rounded = Math.round(n * 10000) / 10000;
    return rounded.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  }

  function fmt2(n) {
    if (n == null || !isFinite(n)) return "—";
    var r = Math.round(n * 100) / 100;
    return r.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtPct(rate) {
    if (rate == null || !isFinite(rate)) return "—";
    var pct = Math.round(rate * 1000) / 10;
    return fmtTrim(pct) + "%";
  }

  function money(n) {
    if (n == null || !isFinite(n)) return "—";
    var rounded = Math.round(n * 100) / 100;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(rounded);
  }

  function diagnose(input) {
    input = input || {};
    var best = null;
    for (var i = 0; i < MODES.length; i++) {
      var mode = MODES[i];
      var count = clampNonNeg(input[mode.field]);
      if (count > 0 && (best == null || count > best.count)) {
        best = {
          id: mode.id,
          label: mode.label,
          cause: mode.cause,
          count: count
        };
      }
    }
    if (!best) {
      return {
        id: NONE.id,
        label: NONE.label,
        cause: NONE.cause,
        count: 0
      };
    }
    return best;
  }

  function calc(input) {
    input = input || {};
    var period = normalizePeriod(input.period);
    var multiplier = multiplierFor(period);
    var totalCalls = clampNonNeg(input.totalCalls);
    var greetingHangups = clampNonNeg(input.greetingHangups);
    var midCallDropoffs = clampNonNeg(input.midCallDropoffs);
    var askedForHuman = clampNonNeg(input.askedForHuman);
    var unbookedMessages = clampNonNeg(input.unbookedMessages);
    var newPatients = clampNonNeg(input.newPatients);
    var existingPatients = clampNonNeg(input.existingPatients);
    var monthlyFee = clampNonNeg(input.monthlyFee);
    var callbackMinutes = clampNonNeg(input.callbackMinutes);
    var hourlyRate = clampNonNeg(input.hourlyRate);

    var completed = newPatients + existingPatients;
    var completionRate = totalCalls > 0 ? completed / totalCalls : null;
    var incompleteRate = completionRate == null ? null : Math.max(0, 1 - completionRate);
    var bookingsExceedCalls = totalCalls > 0 && completed > totalCalls;

    var monthlyTotalCalls = totalCalls * multiplier;
    var monthlyNewPatients = newPatients * multiplier;
    var monthlyExistingPatients = existingPatients * multiplier;
    var monthlyCompleted = completed * multiplier;
    var monthlyGreeting = greetingHangups * multiplier;
    var monthlyDropoffs = midCallDropoffs * multiplier;
    var monthlyAskedForHuman = askedForHuman * multiplier;
    var monthlyMessages = unbookedMessages * multiplier;

    var callbackHours = monthlyMessages * (callbackMinutes / 60);
    var laborCost = callbackHours * hourlyRate;
    var monthlyCost = monthlyFee + laborCost;
    var costPerNewPatient = monthlyNewPatients > 0 ? monthlyCost / monthlyNewPatients : null;

    var failureSum = greetingHangups + midCallDropoffs + askedForHuman + unbookedMessages;
    var bucketsExceedCalls = totalCalls > 0 && failureSum > totalCalls;

    var diagnosis = diagnose({
      greetingHangups: greetingHangups,
      midCallDropoffs: midCallDropoffs,
      askedForHuman: askedForHuman,
      unbookedMessages: unbookedMessages
    });

    var plain = [];
    plain.push(
      "Sample period is " + (period === "month" ? "one month, scaled ×1" : "one week, scaled ×" + fmtTrim(WEEKS_PER_MONTH)) +
      ". 4.33 is 52 ÷ 12, rounded, so a week of calls can be written as a month."
    );
    plain.push(
      "Completed bookings = " + fmtTrim(newPatients) + " new patients + " + fmtTrim(existingPatients) +
      " existing patients = " + fmtTrim(completed) + "."
    );
    if (completionRate == null) {
      plain.push("Task-completion rate is not a number, because total calls is 0. Nothing is divided by zero.");
    } else {
      plain.push(
        "Task-completion rate = " + fmtTrim(completed) + " completed bookings ÷ " + fmtTrim(totalCalls) +
        " calls = " + fmtPct(completionRate) + "."
      );
      plain.push(
        "Incomplete rate = 100% − the completion rate = " + fmtPct(incompleteRate) +
        (bookingsExceedCalls ? ". Bookings exceed the calls entered, so the incomplete rate is shown as 0%." : ".")
      );
    }
    plain.push(
      "Monthly staff callback hours = " + fmtTrim(unbookedMessages) + " unbooked messages × " +
      fmtTrim(multiplier) + " × " + fmtTrim(callbackMinutes) + " minutes ÷ 60 = " + fmt2(callbackHours) + " hours."
    );
    plain.push(
      "Monthly staff callback labor = " + fmt2(callbackHours) + " hours × " + money(hourlyRate) +
      " = " + money(laborCost) + "."
    );
    plain.push(
      "Monthly cost on these numbers = " + money(monthlyFee) + " AI fee + " + money(laborCost) +
      " callback labor = " + money(monthlyCost) + ". The AI fee is already monthly, so it is not multiplied by " +
      fmtTrim(multiplier) + "."
    );
    if (costPerNewPatient == null) {
      plain.push("True cost per booked new patient is not a number, because no new patients were booked. Nothing is divided by zero.");
    } else {
      plain.push(
        "True cost per booked new patient = (" + money(monthlyFee) + " + " + money(laborCost) + ") ÷ " +
        fmt2(monthlyNewPatients) + " monthly booked new patients = " + money(costPerNewPatient) + "."
      );
    }
    plain.push(
      "Top failure mode is the largest of the four counts: greeting hang-ups, mid-call drop-offs, callers who asked for a human with no live transfer, and unbooked messages. A tie goes to the earlier point in the call."
    );
    if (bucketsExceedCalls) {
      plain.push(
        "The four failure counts add up to more than total calls. They can overlap if one call is in more than one bucket. The diagnosis uses the largest count as entered."
      );
    }
    plain.push("Every figure uses only the numbers entered. None of them is a vendor benchmark or a published average.");

    var result = {
      period: period,
      multiplier: multiplier,
      totalCalls: totalCalls,
      greetingHangups: greetingHangups,
      midCallDropoffs: midCallDropoffs,
      askedForHuman: askedForHuman,
      unbookedMessages: unbookedMessages,
      newPatients: newPatients,
      existingPatients: existingPatients,
      monthlyFee: monthlyFee,
      callbackMinutes: callbackMinutes,
      hourlyRate: hourlyRate,
      completed: completed,
      completionRate: completionRate,
      incompleteRate: incompleteRate,
      bookingsExceedCalls: bookingsExceedCalls,
      monthlyTotalCalls: monthlyTotalCalls,
      monthlyNewPatients: monthlyNewPatients,
      monthlyExistingPatients: monthlyExistingPatients,
      monthlyCompleted: monthlyCompleted,
      monthlyGreeting: monthlyGreeting,
      monthlyDropoffs: monthlyDropoffs,
      monthlyAskedForHuman: monthlyAskedForHuman,
      monthlyMessages: monthlyMessages,
      callbackHours: callbackHours,
      laborCost: laborCost,
      monthlyCost: monthlyCost,
      costPerNewPatient: costPerNewPatient,
      failureSum: failureSum,
      bucketsExceedCalls: bucketsExceedCalls,
      diagnosis: diagnosis,
      fixes: FIXES.slice(),
      compare: COMPARE.slice(),
      plain: plain
    };
    result.summary = summaryText(result);
    return result;
  }

  function summaryText(r) {
    r = r || calc(SAMPLE);
    var lines = [];
    lines.push("AI Receptionist Call-Log Failure Audit");
    lines.push(
      "Sample: " + (r.period === "month" ? "1 month, scaled ×1" : "1 week, scaled ×" + fmtTrim(WEEKS_PER_MONTH))
    );
    lines.push("Calls in the sample: " + fmtTrim(r.totalCalls));
    lines.push(
      "Completed bookings: " + fmtTrim(r.completed) + " (" + fmtTrim(r.newPatients) + " new, " +
      fmtTrim(r.existingPatients) + " existing)"
    );
    lines.push("Task-completion rate: " + fmtPct(r.completionRate));
    lines.push("Incomplete rate: " + fmtPct(r.incompleteRate));
    lines.push("");
    lines.push("Failure counts in the sample:");
    lines.push("- Greeting hang-ups: " + fmtTrim(r.greetingHangups));
    lines.push("- Mid-call drop-offs: " + fmtTrim(r.midCallDropoffs));
    lines.push("- Asked for a human, no live transfer: " + fmtTrim(r.askedForHuman));
    lines.push("- Unbooked messages: " + fmtTrim(r.unbookedMessages));
    lines.push("");
    lines.push("Top failure mode: " + r.diagnosis.label);
    lines.push(r.diagnosis.cause);
    lines.push("");
    lines.push("Monthly:");
    lines.push("- Booked new patients: " + fmt2(r.monthlyNewPatients));
    lines.push("- Unbooked messages: " + fmt2(r.monthlyMessages));
    lines.push("- Staff callback hours: " + fmt2(r.callbackHours));
    lines.push("- Staff callback labor: " + money(r.laborCost));
    lines.push("- AI receptionist fee: " + money(r.monthlyFee));
    if (r.costPerNewPatient == null) {
      lines.push("- True cost per booked new patient: not a number (no new patients booked)");
    } else {
      lines.push("- True cost per booked new patient: " + money(r.costPerNewPatient));
    }
    lines.push("");
    lines.push("5-point fix checklist:");
    for (var i = 0; i < r.fixes.length; i++) {
      lines.push((i + 1) + ". " + r.fixes[i]);
    }
    lines.push("");
    lines.push("Voicemail vs human answering service vs AI + live transfer + PMS booking:");
    for (var c = 0; c < r.compare.length; c++) {
      var row = r.compare[c];
      lines.push(
        "- " + row.topic + ": voicemail — " + row.voicemail +
        " Human answering service — " + row.human +
        " AI + live transfer + PMS booking — " + row.ai
      );
    }
    lines.push("");
    lines.push("These figures use only the numbers entered. They are not a vendor benchmark.");
    lines.push("Nothing was stored or sent.");
    return lines.join("\n");
  }

  var api = {
    WEEKS_PER_MONTH: WEEKS_PER_MONTH,
    SAMPLE: SAMPLE,
    DEFAULTS: SAMPLE,
    MODES: MODES,
    FIXES: FIXES,
    COMPARE: COMPARE,
    clampNonNeg: clampNonNeg,
    normalizePeriod: normalizePeriod,
    multiplierFor: multiplierFor,
    diagnose: diagnose,
    calc: calc,
    summaryText: summaryText,
    money: money,
    fmt2: fmt2,
    fmtTrim: fmtTrim,
    fmtPct: fmtPct
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ACFA = api;
})(this);
