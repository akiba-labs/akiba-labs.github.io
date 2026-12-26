/* Overnight web-form lead response calculator.
   Pure arithmetic on the visitor's own numbers. Runs in the browser.
   Nothing is sent or stored. Fields start empty. Placeholders are
   examples of the kind of number to type. They are not defaults
   for this practice. Distinct from the phone missed-call calculator
   and the no-show waitlist calculator. */
(function (root) {
  var RANGE = 0.25;
  var WEEKS_PER_MONTH = 4.33;
  var MONTHS_PER_YEAR = 12;

  var CHECKLIST = [
    "Next-morning web-form callback checklist",
    "Practice: [Practice name]",
    "Who works overnight forms: [Name]",
    "Backup: [Name]",
    "Form inbox / notification path: [website inbox / email / PMS]",
    "Callback number: [phone]",
    "",
    "Open the list",
    "- First thing after open, open overnight web-form submissions before the morning schedule fills.",
    "- Work them in the order they arrived. Write the time each form came in.",
    "- Separate new-patient forms from existing-patient questions.",
    "",
    "Call back",
    "- Call each overnight new-patient form. If nobody answers, leave a short message: first name, practice name, and the callback number. No treatment, tooth, diagnosis, insurance, or other clinical detail.",
    "- Offer a same-day or next available new-patient time if the person still wants to book.",
    "- If the person already booked elsewhere, mark that and stop. Do not keep calling.",
    "- If the person asks not to be contacted, honor that and stop.",
    "",
    "Log and close",
    "- Log every booking, hold, no-answer, and already-booked-elsewhere result in [PMS / list].",
    "- Hand unfinished callbacks to [Backup] before lunch if [Name] cannot finish them.",
    "- Emergencies go to [on-call number]. For a medical emergency, call 911.",
    "",
    "End of the morning list",
    "- [Covering person] notes forms still waiting, messages left, and anything still to return."
  ].join("\n");

  var PRIVACY_NOTE = "Call or text overnight web-form leads only as your office already does for people who asked to be contacted. Keep any message to the minimum necessary: no treatment, tooth, diagnosis, insurance, or other clinical detail. Honor STOP and other opt-out replies. This page is an educational and operational estimate, not legal, financial, or HIPAA advice, and not a TCPA determination for your office.";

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

  function clampPct(n) {
    if (n < 0) return 0;
    if (n > 100) return 100;
    return n;
  }

  function lostFrom(submissionsPerWeek, hoursUntilCallback, bookElsewherePct, bookingRatePct, patientValue) {
    var lostWeek;
    if (hoursUntilCallback === 0) {
      lostWeek = 0;
    } else {
      lostWeek = submissionsPerWeek * (bookElsewherePct / 100) * (bookingRatePct / 100);
    }
    var lostMonth = lostWeek * WEEKS_PER_MONTH;
    var lostYear = lostMonth * MONTHS_PER_YEAR;
    return {
      lostWeek: lostWeek,
      lostMonth: lostMonth,
      lostYear: lostYear,
      valueWeek: lostWeek * patientValue,
      valueMonth: lostMonth * patientValue,
      valueYear: lostYear * patientValue
    };
  }

  function calc(input) {
    input = input || {};

    var submissions = takeNonNeg(input.submissionsPerWeek, "After-hours web-form submissions per week");
    if (submissions.error) return submissions;
    var hours = takeNonNeg(input.hoursUntilCallback, "Hours until the front desk calls back");
    if (hours.error) return hours;
    var elsewhere = takePct(input.bookElsewherePct, "Share of those leads that book elsewhere before the callback");
    if (elsewhere.error) return elsewhere;
    var book = takePct(input.bookingRatePct, "Booking rate if the form is answered the same evening");
    if (book.error) return book;
    var value = takeNonNeg(input.patientValue, "First-year new-patient value");
    if (value.error) return value;

    if (submissions.empty || hours.empty || elsewhere.empty || book.empty || value.empty) {
      return {
        error: "",
        incomplete: true,
        checklist: CHECKLIST,
        privacyNote: PRIVACY_NOTE
      };
    }

    var mid = lostFrom(submissions.value, hours.value, elsewhere.value, book.value, value.value);

    var rawLow = book.value * (1 - RANGE);
    var rawHigh = book.value * (1 + RANGE);
    var lowBookingPct = clampPct(rawLow);
    var highBookingPct = clampPct(rawHigh);
    var highClamped = rawHigh > 100;
    var low = lostFrom(submissions.value, hours.value, elsewhere.value, lowBookingPct, value.value);
    var high = lostFrom(submissions.value, hours.value, elsewhere.value, highBookingPct, value.value);

    if (
      !isFinite(mid.lostWeek) || !isFinite(mid.lostMonth) || !isFinite(mid.lostYear) ||
      !isFinite(mid.valueWeek) || !isFinite(mid.valueMonth) || !isFinite(mid.valueYear) ||
      !isFinite(low.valueMonth) || !isFinite(high.valueMonth) ||
      !isFinite(low.valueYear) || !isFinite(high.valueYear)
    ) {
      return { error: "That number is too large to calculate." };
    }

    var plain = [];
    if (hours.value === 0) {
      plain.push(
        "Hours until the front desk calls back is 0, so there is no overnight delay. Lost new patients per week = 0."
      );
    } else {
      plain.push(
        "Lost new patients per week = after-hours web-form submissions per week × share that book elsewhere before the callback × booking rate if the form is answered the same evening = " +
        fmtTrim(submissions.value) + " × " + fmtTrim(elsewhere.value) + "% × " + fmtTrim(book.value) + "% = " +
        fmt2(mid.lostWeek) + "."
      );
    }
    plain.push(
      "Lost new patients per month = lost new patients per week × 4.33 = " +
      fmt2(mid.lostWeek) + " × 4.33 = " + fmt2(mid.lostMonth) +
      ". 4.33 is 52 ÷ 12, rounded. It is not a measured form volume."
    );
    plain.push(
      "Lost new patients per year = lost new patients per month × 12 = " +
      fmt2(mid.lostMonth) + " × 12 = " + fmt2(mid.lostYear) + "."
    );
    plain.push(
      "Lost first-year value per week = lost new patients per week × first-year new-patient value = " +
      fmt2(mid.lostWeek) + " × " + money(value.value) + " = " + money(mid.valueWeek) + "."
    );
    plain.push(
      "Lost first-year value per month = lost new patients per month × first-year new-patient value = " +
      fmt2(mid.lostMonth) + " × " + money(value.value) + " = " + money(mid.valueMonth) + "."
    );
    plain.push(
      "Lost first-year value per year = lost new patients per year × first-year new-patient value = " +
      fmt2(mid.lostYear) + " × " + money(value.value) + " = " + money(mid.valueYear) + "."
    );
    plain.push(
      "Hours until the front desk calls back = " + fmtTrim(hours.value) +
      ". That wait is the delay this estimate is about. The share that book elsewhere is the number you entered for that wait. Hours are not multiplied a second time."
    );
    plain.push(
      "Low and high move only the same-evening booking rate, 25% down and 25% up" +
      (highClamped ? ", with the high rate stopped at 100%" : "") +
      ". Low booking rate = " + fmtTrim(lowBookingPct) + "%. High booking rate = " + fmtTrim(highBookingPct) + "%" +
      ". Low lost first-year value per month = " + money(low.valueMonth) +
      ". High lost first-year value per month = " + money(high.valueMonth) +
      ". This is a plain range, not a statistical confidence interval."
    );
    plain.push(
      "A lead who books elsewhere is counted as a lost new patient only at the same-evening booking rate you entered. That rate is your assumption about who would have booked if the form had been answered that evening."
    );
    plain.push(
      "Every figure is a number you entered. Placeholders on the form are examples of the kind of number to type. None of them is a published average or a study."
    );

    var sentence;
    if (hours.value === 0) {
      sentence = "Hours until the front desk calls back is 0, so lost new patients and lost first-year value from overnight form delay are 0 on these numbers.";
    } else if (submissions.value === 0 || elsewhere.value === 0 || book.value === 0) {
      sentence = "After-hours submissions, the share that book elsewhere, or the same-evening booking rate is 0, so lost new patients and lost first-year value are 0 on these numbers.";
    } else if (value.value === 0) {
      sentence = "Lost new patients per week: " + fmt2(mid.lostWeek) +
        ". First-year new-patient value is 0, so lost first-year value is 0 on these numbers.";
    } else {
      sentence = "With a callback wait of " + fmtTrim(hours.value) + " hour" + (hours.value === 1 ? "" : "s") +
        ", lost new patients from overnight form delay are " + fmt2(mid.lostWeek) + " per week and " +
        fmt2(mid.lostMonth) + " per month. Lost first-year value per month is " + money(mid.valueMonth) +
        " (" + money(low.valueMonth) + " to " + money(high.valueMonth) + ").";
    }

    var lines = [];
    lines.push("Overnight Web-Form Lead Response Calculator");
    lines.push(sentence);
    lines.push("");
    lines.push("After-hours web-form submissions per week: " + fmtTrim(submissions.value));
    lines.push("Hours until the front desk calls back: " + fmtTrim(hours.value));
    lines.push("Share that book elsewhere before the callback: " + fmtTrim(elsewhere.value) + "%");
    lines.push("Booking rate if answered the same evening: " + fmtTrim(book.value) + "%");
    lines.push("First-year new-patient value: " + money(value.value));
    lines.push("Lost new patients per week: " + fmt2(mid.lostWeek) + " (" + fmt2(low.lostWeek) + " to " + fmt2(high.lostWeek) + ")");
    lines.push("Lost new patients per month: " + fmt2(mid.lostMonth) + " (" + fmt2(low.lostMonth) + " to " + fmt2(high.lostMonth) + ")");
    lines.push("Lost new patients per year: " + fmt2(mid.lostYear) + " (" + fmt2(low.lostYear) + " to " + fmt2(high.lostYear) + ")");
    lines.push("Lost first-year value per week: " + money(mid.valueWeek) + " (" + money(low.valueWeek) + " to " + money(high.valueWeek) + ")");
    lines.push("Lost first-year value per month: " + money(mid.valueMonth) + " (" + money(low.valueMonth) + " to " + money(high.valueMonth) + ")");
    lines.push("Lost first-year value per year: " + money(mid.valueYear) + " (" + money(low.valueYear) + " to " + money(high.valueYear) + ")");
    lines.push("");
    lines.push(CHECKLIST);
    lines.push("");
    lines.push(PRIVACY_NOTE);
    lines.push("Educational estimate only. Not legal, financial, or HIPAA advice. Numbers are user-entered estimates.");
    lines.push("Nothing was stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-web-lead-response/");

    return {
      error: "",
      incomplete: false,
      submissionsPerWeek: submissions.value,
      hoursUntilCallback: hours.value,
      bookElsewherePct: elsewhere.value,
      bookingRatePct: book.value,
      patientValue: value.value,
      lostWeek: mid.lostWeek,
      lostMonth: mid.lostMonth,
      lostYear: mid.lostYear,
      valueWeek: mid.valueWeek,
      valueMonth: mid.valueMonth,
      valueYear: mid.valueYear,
      lowBookingPct: lowBookingPct,
      highBookingPct: highBookingPct,
      highClamped: highClamped,
      lowLostWeek: low.lostWeek,
      highLostWeek: high.lostWeek,
      lowLostMonth: low.lostMonth,
      highLostMonth: high.lostMonth,
      lowLostYear: low.lostYear,
      highLostYear: high.lostYear,
      lowValueWeek: low.valueWeek,
      highValueWeek: high.valueWeek,
      lowValueMonth: low.valueMonth,
      highValueMonth: high.valueMonth,
      lowValueYear: low.valueYear,
      highValueYear: high.valueYear,
      sentence: sentence,
      plain: plain,
      checklist: CHECKLIST,
      privacyNote: PRIVACY_NOTE,
      summary: lines.join("\n")
    };
  }

  var api = {
    RANGE: RANGE,
    WEEKS_PER_MONTH: WEEKS_PER_MONTH,
    MONTHS_PER_YEAR: MONTHS_PER_YEAR,
    CHECKLIST: CHECKLIST,
    PRIVACY_NOTE: PRIVACY_NOTE,
    lostFrom: lostFrom,
    clampPct: clampPct,
    calc: calc,
    money: money,
    cents: cents,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DWLR = api;
})(this);
