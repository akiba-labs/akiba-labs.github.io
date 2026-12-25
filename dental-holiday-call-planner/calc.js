/* Dental holiday closure and year-end benefits call planner.
   Pure arithmetic on the visitor's own numbers. Runs in the browser.
   Nothing is sent or stored. Fields start empty. Placeholders are
   examples of the kind of number to type. They are not Annie figures
   and not defaults for this practice. */
(function (root) {
  var RANGE = 0.25;

  var SOURCE_URL = "https://www.dentistrytoday.com/dental-holiday-report-reveals-when-practices-miss-calls/";
  var SOURCE_NAME = "Dentistry Today, 8 Dec 2026, Annie's Annual Dental Holiday Report";

  var CONTEXT_NOTE = [
    SOURCE_NAME + " reported that Christmas-week calls were down 27% but concentrated.",
    "Friday 26 Dec 2025 volume was 5% above a normal Friday, and 85% of practices still got calls.",
    "The week between Christmas and New Year averaged 7 missed calls a day, including 3 from new patients.",
    "After-hours share was 22.9% from Thanksgiving week through New Year's week, peaking at 25% in Christmas week.",
    "January calls were 18% above normal while schedules were the emptiest.",
    "Those published figures are context only. They are not defaults for this practice.",
    "Source: " + SOURCE_URL
  ].join(" ");

  var CHECKLIST = [
    "Holiday call-coverage checklist",
    "Practice: [Practice name]",
    "Holiday window: [dates]",
    "Who covers phones: [Name]",
    "Backup: [Name]",
    "After-hours path: [voicemail / answering path]",
    "On-call number: [on-call number]",
    "",
    "26 Dec",
    "- Name who answers the main line on 26 Dec, even if the office is closed that day.",
    "- If nobody is in the office, confirm the closed-day answering path before 26 Dec.",
    "- Check voicemail at [times] on 26 Dec and return new-patient calls the same day.",
    "- After hours on 26 Dec: [after-hours path]. Emergencies go to [on-call number]. For a medical emergency, call 911.",
    "",
    "28-30 Dec",
    "- Staff 28, 29, and 30 Dec with a named person on phones during open hours.",
    "- If the desk is already on a call, [Backup] picks up, or the call follows [voicemail / answering path].",
    "- Cover the lunch hour on 28-30 Dec. Write who answers while the desk is at lunch.",
    "- Return missed calls and new-patient messages before close on each of those days.",
    "- Log every booking, hold, and callback in [PMS / list].",
    "",
    "First Monday back",
    "- Staff the first Monday back with a named person on phones from open to close.",
    "- Work the voicemail and missed-call list from the closed days first thing that morning.",
    "- Return new-patient calls before the afternoon schedule fills.",
    "- Confirm who covers lunch and who covers after hours on that Monday.",
    "",
    "End of the holiday window",
    "- [Covering person] notes unanswered calls, messages left, and anything still to return."
  ].join("\n");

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

  function takeCovered(v) {
    if (v === true || v === 1 || v === "1" || v === "true" || v === "on" || v === "yes") {
      return { value: true };
    }
    if (v === false || v === 0 || v === "0" || v === "false" || v === "off" || v === "no") {
      return { value: false };
    }
    if (blank(v)) return { empty: true };
    return { error: "Say whether phones are covered on closed days." };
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

  function missedFrom(closedDayCalls, phonesCovered, afterHoursSharePct) {
    if (phonesCovered) return closedDayCalls * (afterHoursSharePct / 100);
    return closedDayCalls;
  }

  function valueFrom(missedCalls, newPatientSharePct, bookingRatePct, patientValue) {
    var missedNewPatientCalls = missedCalls * (newPatientSharePct / 100);
    var missedNewPatients = missedNewPatientCalls * (bookingRatePct / 100);
    return {
      missedNewPatientCalls: missedNewPatientCalls,
      missedNewPatients: missedNewPatients,
      missedValue: missedNewPatients * patientValue
    };
  }

  function calc(input) {
    input = input || {};

    var closed = takeNonNeg(input.closedWeekdays, "Planned closed weekdays in the holiday window");
    if (closed.error) return closed;
    var daily = takeNonNeg(input.typicalDailyCalls, "Typical daily calls");
    if (daily.error) return daily;
    var after = takePct(input.afterHoursSharePct, "After-hours share");
    if (after.error) return after;
    var news = takePct(input.newPatientSharePct, "New-patient share");
    if (news.error) return news;
    var book = takePct(input.bookingRatePct, "Booking rate");
    if (book.error) return book;
    var value = takeNonNeg(input.patientValue, "First-year new-patient value");
    if (value.error) return value;
    var covered = takeCovered(input.phonesCovered);
    if (covered.error) return covered;

    if (closed.empty || daily.empty || after.empty || news.empty || book.empty || value.empty || covered.empty) {
      return {
        error: "",
        incomplete: true,
        checklist: CHECKLIST,
        contextNote: CONTEXT_NOTE,
        sourceUrl: SOURCE_URL
      };
    }

    var closedDayCalls = closed.value * daily.value;
    var afterHoursCalls = closedDayCalls * (after.value / 100);
    var missedCalls = missedFrom(closedDayCalls, covered.value, after.value);
    var mid = valueFrom(missedCalls, news.value, book.value, value.value);

    var rawLow = book.value * (1 - RANGE);
    var rawHigh = book.value * (1 + RANGE);
    var lowBookingPct = clampPct(rawLow);
    var highBookingPct = clampPct(rawHigh);
    var highClamped = rawHigh > 100;
    var low = valueFrom(missedCalls, news.value, lowBookingPct, value.value);
    var high = valueFrom(missedCalls, news.value, highBookingPct, value.value);

    if (
      !isFinite(closedDayCalls) || !isFinite(afterHoursCalls) || !isFinite(missedCalls) ||
      !isFinite(mid.missedNewPatients) || !isFinite(mid.missedValue) ||
      !isFinite(low.missedValue) || !isFinite(high.missedValue)
    ) {
      return { error: "That number is too large to calculate." };
    }

    var plain = [];
    plain.push(
      "Closed-day calls = planned closed weekdays × typical daily calls = " +
      fmtTrim(closed.value) + " × " + fmtTrim(daily.value) + " = " + fmt2(closedDayCalls) + "."
    );
    plain.push(
      "After-hours calls on those closed weekdays = closed-day calls × after-hours share = " +
      fmt2(closedDayCalls) + " × " + fmtTrim(after.value) + "% = " + fmt2(afterHoursCalls) + "."
    );
    if (covered.value) {
      plain.push(
        "Phones are covered on closed days, so missed calls across the closure = after-hours calls on those closed weekdays = " +
        fmt2(missedCalls) + ". Coverage is treated as answering the rest of the closed-day calls."
      );
    } else {
      plain.push(
        "Phones are not covered on closed days, so missed calls across the closure = closed-day calls = " +
        fmt2(missedCalls) + ". The after-hours share is still shown beside that total."
      );
    }
    plain.push(
      "Missed new-patient calls = missed calls × new-patient share = " +
      fmt2(missedCalls) + " × " + fmtTrim(news.value) + "% = " + fmt2(mid.missedNewPatientCalls) + "."
    );
    plain.push(
      "Missed new patients = missed new-patient calls × booking rate = " +
      fmt2(mid.missedNewPatientCalls) + " × " + fmtTrim(book.value) + "% = " + fmt2(mid.missedNewPatients) + "."
    );
    plain.push(
      "Missed new-patient value = missed new patients × first-year new-patient value = " +
      fmt2(mid.missedNewPatients) + " × " + money(value.value) + " = " + money(mid.missedValue) + "."
    );
    plain.push(
      "Low and high move only the booking rate, 25% down and 25% up" +
      (highClamped ? ", with the high rate stopped at 100%" : "") +
      ". Low booking rate = " + fmtTrim(lowBookingPct) + "%. High booking rate = " + fmtTrim(highBookingPct) + "%" +
      ". Low missed new-patient value = " + money(low.missedValue) +
      ". High missed new-patient value = " + money(high.missedValue) +
      ". This is a plain range, not a statistical confidence interval."
    );
    plain.push(
      "Every figure is a number you entered. Placeholders on the form are examples of the kind of number to type. None of the Annie / Dentistry Today figures are used as defaults for this practice."
    );

    var sentence;
    if (closed.value === 0 || daily.value === 0) {
      sentence = "No closed weekdays or no typical daily calls are entered, so missed calls and missed new-patient value are 0 on these numbers.";
    } else if (covered.value && after.value === 0) {
      sentence = "Phones are covered on closed days and the after-hours share is 0, so missed calls and missed new-patient value are 0 on these numbers.";
    } else if (news.value === 0 || book.value === 0 || value.value === 0) {
      sentence = "Missed calls across the closure: " + fmt2(missedCalls) +
        ". New-patient share, booking rate, or first-year value is 0, so missed new-patient value is 0 on these numbers.";
    } else {
      sentence = "Across " + fmtTrim(closed.value) + " closed weekday" + (closed.value === 1 ? "" : "s") +
        ", missed calls are " + fmt2(missedCalls) +
        " and missed new-patient value is " + money(mid.missedValue) +
        " (" + money(low.missedValue) + " to " + money(high.missedValue) + ").";
    }

    var lines = [];
    lines.push("Dental Holiday Closure & Year-End Benefits Call Planner");
    lines.push(sentence);
    lines.push("");
    lines.push("Planned closed weekdays: " + fmtTrim(closed.value));
    lines.push("Typical daily calls: " + fmtTrim(daily.value));
    lines.push("After-hours share: " + fmtTrim(after.value) + "%");
    lines.push("New-patient share: " + fmtTrim(news.value) + "%");
    lines.push("Booking rate: " + fmtTrim(book.value) + "%");
    lines.push("First-year new-patient value: " + money(value.value));
    lines.push("Phones covered on closed days: " + (covered.value ? "yes" : "no"));
    lines.push("Closed-day calls: " + fmt2(closedDayCalls));
    lines.push("After-hours calls on closed weekdays: " + fmt2(afterHoursCalls));
    lines.push("Missed calls across the closure: " + fmt2(missedCalls));
    lines.push("Missed new patients: " + fmt2(mid.missedNewPatients) + " (" + fmt2(low.missedNewPatients) + " to " + fmt2(high.missedNewPatients) + ")");
    lines.push("Missed new-patient value: " + money(mid.missedValue) + " (" + money(low.missedValue) + " to " + money(high.missedValue) + ")");
    lines.push("");
    lines.push(CHECKLIST);
    lines.push("");
    lines.push(CONTEXT_NOTE);
    lines.push("Educational estimate only. Not legal, financial, or HIPAA advice. Numbers are user-entered estimates.");
    lines.push("Nothing was stored or sent.");
    lines.push("https://akiba-labs.github.io/dental-holiday-call-planner/");

    return {
      error: "",
      incomplete: false,
      closedWeekdays: closed.value,
      typicalDailyCalls: daily.value,
      afterHoursSharePct: after.value,
      newPatientSharePct: news.value,
      bookingRatePct: book.value,
      patientValue: value.value,
      phonesCovered: covered.value,
      closedDayCalls: closedDayCalls,
      afterHoursCalls: afterHoursCalls,
      missedCalls: missedCalls,
      missedNewPatientCalls: mid.missedNewPatientCalls,
      missedNewPatients: mid.missedNewPatients,
      missedValue: mid.missedValue,
      lowBookingPct: lowBookingPct,
      highBookingPct: highBookingPct,
      highClamped: highClamped,
      lowMissedNewPatients: low.missedNewPatients,
      highMissedNewPatients: high.missedNewPatients,
      lowMissedValue: low.missedValue,
      highMissedValue: high.missedValue,
      sentence: sentence,
      plain: plain,
      checklist: CHECKLIST,
      contextNote: CONTEXT_NOTE,
      sourceUrl: SOURCE_URL,
      summary: lines.join("\n")
    };
  }

  var api = {
    RANGE: RANGE,
    SOURCE_URL: SOURCE_URL,
    SOURCE_NAME: SOURCE_NAME,
    CONTEXT_NOTE: CONTEXT_NOTE,
    CHECKLIST: CHECKLIST,
    missedFrom: missedFrom,
    clampPct: clampPct,
    calc: calc,
    money: money,
    cents: cents,
    fmt2: fmt2,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DHCP = api;
})(this);
