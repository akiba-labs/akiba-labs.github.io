/* Dental unscheduled treatment follow-up calculator.
   Pure arithmetic on the visitor's own numbers. Runs in the browser.
   Nothing is sent or stored. Fields start empty. Placeholders are
   examples of the kind of number to type. They are not defaults
   for this practice. Distinct from the hygiene recall calculator
   and the holiday closure call planner. */
(function (root) {
  var CHECKLIST = [
    "First-day-back unscheduled treatment callback checklist",
    "Practice: [Practice name]",
    "Who works the list: [Name]",
    "Backup: [Name]",
    "List source: [PMS unscheduled treatment report]",
    "Callback number: [phone]",
    "Year-end date: 31 Dec",
    "",
    "Pull the list",
    "- First thing on the first day back, pull accepted treatment plans that are not yet scheduled.",
    "- Mark plans whose remaining insurance benefits expire on 31 Dec. Work those first.",
    "- Separate plans already contacted from plans not yet contacted.",
    "",
    "Call back",
    "- Call each unscheduled plan on the year-end list. If nobody answers, leave a short message: first name, practice name, and the callback number. No treatment, tooth, diagnosis, insurance, or other clinical detail.",
    "- Offer a time before 31 Dec if the person still wants to schedule.",
    "- If the person already scheduled, mark that and stop.",
    "- If the person asks not to be contacted, honor that and stop.",
    "",
    "Log and close",
    "- Log every booking, hold, no-answer, and already-scheduled result in [PMS / list].",
    "- Hand unfinished callbacks to [Backup] before lunch if [Name] cannot finish them.",
    "- Emergencies go to [on-call number]. For a medical emergency, call 911.",
    "",
    "End of the first-day list",
    "- [Covering person] notes plans still waiting, messages left, and anything still to return before 31 Dec."
  ].join("\n");

  var PRIVACY_NOTE = "Call or text patients about unscheduled treatment only as your office already does for people who can be contacted. Keep any message to the minimum necessary: no treatment, tooth, diagnosis, insurance, or other clinical detail. Honor STOP and other opt-out replies. This page is an educational and operational estimate, not legal, financial, or HIPAA advice, and not a TCPA determination for your office.";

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
    if (blank(v)) return { empty: true };
    var n = readNum(v);
    if (n === null) return { error: "Enter a number for " + label + "." };
    if (n < 0) return { error: label + " cannot be negative." };
    return { value: n };
  }

  function takePct(v, label) {
    if (blank(v)) return { empty: true };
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

  function figuresFrom(plans, expirePct, treatmentValue, contactRatePct, bookAfterFollowUpPct) {
    var unscheduledProduction = plans * treatmentValue;
    var expireShare = expirePct / 100;
    var contactShare = contactRatePct / 100;
    var bookShare = bookAfterFollowUpPct / 100;
    var yearEndPlans = plans * expireShare;
    var yearEndProduction = yearEndPlans * treatmentValue;
    var notYetContacted = yearEndPlans * (1 - contactShare);
    var expectedBookings = notYetContacted * bookShare;
    var recoverableValue = expectedBookings * treatmentValue;
    return {
      unscheduledProduction: unscheduledProduction,
      yearEndPlans: yearEndPlans,
      yearEndProduction: yearEndProduction,
      notYetContacted: notYetContacted,
      expectedBookings: expectedBookings,
      recoverableValue: recoverableValue
    };
  }

  function calc(input) {
    input = input || {};

    var plans = takeNonNeg(input.unscheduledPlans, "Accepted-but-unscheduled treatment plans");
    if (plans.error) return plans;
    var expire = takePct(input.expirePct, "Share of those plans whose benefits expire 31 Dec");
    if (expire.error) return expire;
    var value = takeNonNeg(input.treatmentValue, "Average accepted-treatment value");
    if (value.error) return value;
    var contact = takePct(input.contactRatePct, "Current follow-up contact rate");
    if (contact.error) return contact;
    var book = takePct(input.bookAfterFollowUpPct, "Share that book after a follow-up");
    if (book.error) return book;

    if (plans.empty || expire.empty || value.empty || contact.empty || book.empty) {
      return {
        error: "",
        incomplete: true,
        checklist: CHECKLIST,
        privacyNote: PRIVACY_NOTE
      };
    }

    var mid = figuresFrom(plans.value, expire.value, value.value, contact.value, book.value);

    if (
      !isFinite(mid.unscheduledProduction) || !isFinite(mid.yearEndPlans) ||
      !isFinite(mid.yearEndProduction) || !isFinite(mid.notYetContacted) ||
      !isFinite(mid.expectedBookings) || !isFinite(mid.recoverableValue)
    ) {
      return { error: "That number is too large to calculate." };
    }

    var plain = [];
    plain.push(
      "Estimated unscheduled production = accepted-but-unscheduled treatment plans × average accepted-treatment value = " +
      fmtTrim(plans.value) + " × " + money(value.value) + " = " + money(mid.unscheduledProduction) + "."
    );
    plain.push(
      "Plans whose benefits expire 31 Dec = accepted-but-unscheduled treatment plans × share whose benefits expire 31 Dec = " +
      fmtTrim(plans.value) + " × " + fmtTrim(expire.value) + "% = " + fmt2(mid.yearEndPlans) + "."
    );
    plain.push(
      "Year-end expiring production = plans whose benefits expire 31 Dec × average accepted-treatment value = " +
      fmt2(mid.yearEndPlans) + " × " + money(value.value) + " = " + money(mid.yearEndProduction) + "."
    );
    plain.push(
      "Plans not yet contacted among that year-end list = plans whose benefits expire 31 Dec × (100% − current follow-up contact rate) = " +
      fmt2(mid.yearEndPlans) + " × (100% − " + fmtTrim(contact.value) + "%) = " + fmt2(mid.notYetContacted) + "."
    );
    plain.push(
      "Expected bookings if those remaining plans are followed up = plans not yet contacted × share that book after a follow-up = " +
      fmt2(mid.notYetContacted) + " × " + fmtTrim(book.value) + "% = " + fmt2(mid.expectedBookings) + "."
    );
    plain.push(
      "Estimated recoverable value before year-end = expected bookings × average accepted-treatment value = " +
      fmt2(mid.expectedBookings) + " × " + money(value.value) + " = " + money(mid.recoverableValue) + "."
    );
    plain.push(
      "The current follow-up contact rate is the share of the year-end list you already contact. Recoverable value is the remaining uncontacted share, not a second count of plans already being worked."
    );
    plain.push(
      "Every figure is a number you entered. Placeholders on the form are examples of the kind of number to type. None of them is a published average or a study."
    );

    var sentence;
    if (plans.value === 0) {
      sentence = "Accepted-but-unscheduled treatment plans are 0, so unscheduled production and recoverable value before year-end are 0 on these numbers.";
    } else if (expire.value === 0) {
      sentence = "Unscheduled production is " + money(mid.unscheduledProduction) +
        ". The share whose benefits expire 31 Dec is 0, so recoverable value before year-end is 0 on these numbers.";
    } else if (contact.value === 100) {
      sentence = "Unscheduled production is " + money(mid.unscheduledProduction) +
        ". The current follow-up contact rate is 100%, so remaining recoverable value before year-end is 0 on these numbers.";
    } else if (book.value === 0) {
      sentence = "Unscheduled production is " + money(mid.unscheduledProduction) +
        ". The share that book after a follow-up is 0, so recoverable value before year-end is 0 on these numbers.";
    } else if (value.value === 0) {
      sentence = "Average accepted-treatment value is 0, so unscheduled production and recoverable value before year-end are 0 on these numbers.";
    } else {
      sentence = "Unscheduled production is " + money(mid.unscheduledProduction) +
        ". Recoverable value before year-end, from year-end plans not yet contacted, is " +
        money(mid.recoverableValue) + ".";
    }

    var lines = [];
    lines.push("Dental Unscheduled Treatment Follow-Up Calculator");
    lines.push(sentence);
    lines.push("");
    lines.push("Accepted-but-unscheduled treatment plans: " + fmtTrim(plans.value));
    lines.push("Share whose benefits expire 31 Dec: " + fmtTrim(expire.value) + "%");
    lines.push("Average accepted-treatment value: " + money(value.value));
    lines.push("Current follow-up contact rate: " + fmtTrim(contact.value) + "%");
    lines.push("Share that book after a follow-up: " + fmtTrim(book.value) + "%");
    lines.push("Estimated unscheduled production: " + money(mid.unscheduledProduction));
    lines.push("Plans whose benefits expire 31 Dec: " + fmt2(mid.yearEndPlans));
    lines.push("Year-end expiring production: " + money(mid.yearEndProduction));
    lines.push("Plans not yet contacted: " + fmt2(mid.notYetContacted));
    lines.push("Expected bookings if those remaining plans are followed up: " + fmt2(mid.expectedBookings));
    lines.push("Estimated recoverable value before year-end: " + money(mid.recoverableValue));
    lines.push("");
    lines.push(CHECKLIST);
    lines.push("");
    lines.push(PRIVACY_NOTE);
    lines.push("Educational estimate only. Not legal, financial, or HIPAA advice. Numbers are user-entered estimates.");
    lines.push("Nothing was stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-unscheduled-treatment/");

    return {
      error: "",
      incomplete: false,
      unscheduledPlans: plans.value,
      expirePct: expire.value,
      treatmentValue: value.value,
      contactRatePct: contact.value,
      bookAfterFollowUpPct: book.value,
      unscheduledProduction: mid.unscheduledProduction,
      yearEndPlans: mid.yearEndPlans,
      yearEndProduction: mid.yearEndProduction,
      notYetContacted: mid.notYetContacted,
      expectedBookings: mid.expectedBookings,
      recoverableValue: mid.recoverableValue,
      sentence: sentence,
      plain: plain,
      checklist: CHECKLIST,
      privacyNote: PRIVACY_NOTE,
      summary: lines.join("\n")
    };
  }

  var api = {
    CHECKLIST: CHECKLIST,
    PRIVACY_NOTE: PRIVACY_NOTE,
    figuresFrom: figuresFrom,
    calc: calc,
    money: money,
    cents: cents,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DUTF = api;
})(this);
