/* Dental front-desk cost: today's desk vs a second schedule plus an AI tool.
   Pure arithmetic on the caller's own numbers. Runs in the browser.
   Nothing is sent or stored. Defaults are example assumptions, not a wage survey.
   Emergencies, angry or upset patients, and money or treatment-plan talks
   stay at 0% AI. That lock is by task id, not by a flag the caller can flip. */
(function (root) {
  var WEEKS_PER_MONTH = 4.33;
  var AUTOMATE_AT = 60;
  var ASSIST_AT = 20;

  var TASKS = [
    { id: "phones", name: "Phones and booking", locked: false, hours: 10, aiPct: 80, why: "" },
    { id: "confirmations", name: "Appointment confirmations and reminders", locked: false, hours: 5, aiPct: 80, why: "" },
    { id: "insurance", name: "Insurance verification", locked: false, hours: 5, aiPct: 40, why: "" },
    { id: "reviews", name: "Review requests", locked: false, hours: 2, aiPct: 50, why: "" },
    { id: "afterHours", name: "After-hours calls", locked: false, hours: 5, aiPct: 20, why: "" },
    {
      id: "emergencies",
      name: "Emergencies and triage hand-off",
      locked: true,
      hours: 4,
      aiPct: 0,
      why: "A caller who might need urgent care gets a person, not an automated answer."
    },
    {
      id: "angry",
      name: "Angry or upset patients",
      locked: true,
      hours: 4,
      aiPct: 0,
      why: "An upset patient needs a person who can listen and decide."
    },
    {
      id: "money",
      name: "Money and treatment-plan conversations",
      locked: true,
      hours: 5,
      aiPct: 0,
      why: "Fees and treatment-plan money stay with a person the patient can question."
    }
  ];

  function isLocked(id) {
    return id === "emergencies" || id === "angry" || id === "money";
  }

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

  function effectiveAiPct(id, pct) {
    if (isLocked(id)) return 0;
    if (blank(pct)) return 0;
    var n = readNum(pct);
    return n === null ? 0 : n;
  }

  function verdictFor(id, pct) {
    if (isLocked(id)) return "Keep human";
    var n = readNum(pct);
    if (n === null) return "Keep human";
    if (n >= AUTOMATE_AT) return "Automate";
    if (n >= ASSIST_AT) return "Assist";
    return "Keep human";
  }

  function monthlyPayroll(wage, hours, overheadPct) {
    return wage * hours * WEEKS_PER_MONTH * (1 + overheadPct / 100);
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

  function fmtTrim(n) {
    var rounded = Math.round(n * 10000) / 10000;
    return rounded.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  }

  function taskDefaults() {
    return TASKS.map(function (t) {
      return { id: t.id, hours: t.hours, aiPct: isLocked(t.id) ? 0 : t.aiPct };
    });
  }

  var DEFAULTS = {
    currentWage: 36,
    currentHours: 40,
    overheadPct: 25,
    optionWage: 18,
    optionHours: 24,
    aiMonthly: 300,
    tasks: taskDefaults()
  };

  function resolveTasks(inputTasks) {
    var supplied = null;
    if (inputTasks != null) {
      if (!Array.isArray(inputTasks)) return { error: "Task list is not a list." };
      supplied = {};
      for (var i = 0; i < inputTasks.length; i++) {
        var row = inputTasks[i];
        if (row && row.id) supplied[row.id] = row;
      }
    }
    var tasks = [];
    for (var t = 0; t < TASKS.length; t++) {
      var spec = TASKS[t];
      var row = supplied ? (supplied[spec.id] || { hours: 0, aiPct: 0 }) : { hours: spec.hours, aiPct: spec.aiPct };
      var hours = takeNonNeg(row.hours, spec.name + " hours per week");
      if (hours.error) return hours;
      var pct;
      if (isLocked(spec.id)) {
        pct = 0;
      } else {
        var got = takePct(row.aiPct, spec.name + " AI share");
        if (got.error) return got;
        pct = got.value;
      }
      var freed = hours.value * (pct / 100);
      tasks.push({
        id: spec.id,
        name: spec.name,
        locked: isLocked(spec.id),
        why: spec.why,
        hours: hours.value,
        aiPct: pct,
        hoursFreed: freed,
        verdict: verdictFor(spec.id, pct)
      });
    }
    return { tasks: tasks };
  }

  function sentenceFor(today, option, difference, hoursFreed) {
    var head;
    if (cents(difference) === 0) {
      head = "Staff plus AI costs the same " + money(today) + " a month as today's front desk on these numbers.";
    } else if (difference > 0) {
      head = "Staff plus AI is " + money(difference) + " a month lower than today's front desk (" + money(option) + " versus " + money(today) + ").";
    } else {
      head = "Staff plus AI is " + money(Math.abs(difference)) + " a month higher than today's front desk (" + money(option) + " versus " + money(today) + ").";
    }
    return head + " The task table marks " + fmtTrim(hoursFreed) + " hours a week for AI.";
  }

  function calc(input) {
    input = input || {};
    var wage = takeNonNeg(input.currentWage, "Current hourly wage");
    if (wage.error) return wage;
    var hours = takeNonNeg(input.currentHours, "Current hours per week");
    if (hours.error) return hours;
    var overhead = takeNonNeg(input.overheadPct, "Payroll overhead");
    if (overhead.error) return overhead;
    var optionWage = takeNonNeg(input.optionWage, "Option B hourly wage");
    if (optionWage.error) return optionWage;
    var optionHours = takeNonNeg(input.optionHours, "Option B hours per week");
    if (optionHours.error) return optionHours;
    var ai = takeNonNeg(input.aiMonthly, "AI tool monthly cost");
    if (ai.error) return ai;
    var resolved = resolveTasks(input.tasks);
    if (resolved.error) return resolved;

    var todayMonthly = monthlyPayroll(wage.value, hours.value, overhead.value);
    var optionPayroll = monthlyPayroll(optionWage.value, optionHours.value, overhead.value);
    var optionMonthly = optionPayroll + ai.value;
    var difference = todayMonthly - optionMonthly;
    var hoursFreed = 0;
    var taskHours = 0;
    for (var i = 0; i < resolved.tasks.length; i++) {
      hoursFreed += resolved.tasks[i].hoursFreed;
      taskHours += resolved.tasks[i].hours;
    }
    if (!isFinite(todayMonthly) || !isFinite(optionMonthly) || !isFinite(hoursFreed)) {
      return { error: "That number is too large to calculate." };
    }

    var hoursCut = hours.value - optionHours.value;
    var plain = [];
    plain.push(
      "Monthly payroll = hourly wage × hours per week × 4.33 × (1 + overhead ÷ 100). 4.33 is 52 ÷ 12, rounded, so one week of pay can be written as a month. It is not a measured workweek."
    );
    plain.push(
      "Today = " + fmtTrim(wage.value) + " × " + fmtTrim(hours.value) + " × 4.33 × (1 + " +
      fmtTrim(overhead.value) + "%) = " + money(todayMonthly) + "."
    );
    plain.push(
      "Staff + AI payroll = " + fmtTrim(optionWage.value) + " × " + fmtTrim(optionHours.value) +
      " × 4.33 × (1 + " + fmtTrim(overhead.value) + "%) = " + money(optionPayroll) +
      ". The same overhead percent is used for both. It is a number you entered, or an example assumption still in the form."
    );
    plain.push(
      "AI tool monthly cost = " + money(ai.value) + ", added after payroll. It is not multiplied by the overhead percent. Staff + AI total = " +
      money(optionPayroll) + " + " + money(ai.value) + " = " + money(optionMonthly) + "."
    );
    plain.push(
      "Monthly difference = today − staff + AI = " + money(todayMonthly) + " − " + money(optionMonthly) +
      " = " + money(difference) + ". Positive means staff + AI is lower on these numbers."
    );
    plain.push(
      "Task hours add up to " + fmtTrim(taskHours) + ". Today's paid hours are " + fmtTrim(hours.value) +
      ". Monthly cost uses the paid hours. Hours freed uses the task hours times the shares you entered."
    );
    if (hoursCut > 0) {
      plain.push(
        "Option B has " + fmtTrim(hoursCut) + " fewer paid hours a week than today (" +
        fmtTrim(hours.value) + " down to " + fmtTrim(optionHours.value) + ")."
      );
    } else if (hoursCut < 0) {
      plain.push(
        "Option B has " + fmtTrim(-hoursCut) + " more paid hours a week than today (" +
        fmtTrim(hours.value) + " up to " + fmtTrim(optionHours.value) + ")."
      );
    } else {
      plain.push(
        "Option B has the same " + fmtTrim(hours.value) + " paid hours a week as today. The task table does not change the paid schedule."
      );
    }
    plain.push(
      "Hours marked for AI = " + fmtTrim(hoursFreed) + " per week. Locked tasks (emergencies and triage hand-off, angry or upset patients, money and treatment-plan conversations) count as 0% even if a higher share is typed. Savings only exist if hours are actually reduced or redeployed. If you still pay someone for the old hours, this difference is not your bill."
    );
    plain.push(
      "Where it is required, the AI must disclose that it is not a human. This page does not decide whether that applies to your office."
    );
    plain.push(
      "Every wage, hour, overhead, tool price, and percent is a number you entered, or an example assumption still in the form. None of them is a published average or a study."
    );

    var sentence = sentenceFor(todayMonthly, optionMonthly, difference, hoursFreed);
    var lines = [];
    lines.push(sentence);
    lines.push("");
    lines.push("Today: " + money(todayMonthly) + " a month.");
    lines.push("Staff + AI: " + money(optionMonthly) + " a month.");
    lines.push("Monthly difference (today minus staff + AI): " + money(difference) + ".");
    lines.push("Hours marked for AI: " + fmtTrim(hoursFreed) + " per week.");
    lines.push("Paid hours: " + fmtTrim(hours.value) + " today, " + fmtTrim(optionHours.value) + " on staff + AI.");
    lines.push("");
    lines.push("Tasks:");
    for (var k = 0; k < resolved.tasks.length; k++) {
      var task = resolved.tasks[k];
      var line = "- " + task.name + ": " + task.verdict + " (" + fmtTrim(task.aiPct) + "% of " + fmtTrim(task.hours) + " h)";
      if (task.locked) line += ". " + task.why;
      lines.push(line);
    }
    lines.push("");
    lines.push("Savings only exist if hours are actually reduced or redeployed. A lower monthly figure is not money back unless the paid schedule changes, or the person spends that time on other work you would otherwise pay for.");
    lines.push("Where it is required, the AI must disclose that it is not a human. This page does not decide whether that applies to your office.");
    lines.push("Not legal, medical, or financial advice. Example assumptions are not a wage survey. Nothing is stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-front-desk-cost/");

    return {
      error: "",
      currentWage: wage.value,
      currentHours: hours.value,
      overheadPct: overhead.value,
      optionWage: optionWage.value,
      optionHours: optionHours.value,
      aiMonthly: ai.value,
      todayMonthly: todayMonthly,
      optionPayroll: optionPayroll,
      optionMonthly: optionMonthly,
      difference: difference,
      hoursFreed: hoursFreed,
      hoursCut: hoursCut,
      taskHours: taskHours,
      tasks: resolved.tasks,
      sentence: sentence,
      plain: plain,
      summary: lines.join("\n")
    };
  }

  var api = {
    WEEKS_PER_MONTH: WEEKS_PER_MONTH,
    AUTOMATE_AT: AUTOMATE_AT,
    ASSIST_AT: ASSIST_AT,
    TASKS: TASKS,
    DEFAULTS: DEFAULTS,
    isLocked: isLocked,
    effectiveAiPct: effectiveAiPct,
    verdictFor: verdictFor,
    monthlyPayroll: monthlyPayroll,
    calc: calc,
    money: money,
    cents: cents,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DFDC = api;
})(this);
