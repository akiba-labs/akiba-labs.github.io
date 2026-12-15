/* Dental review-request kit. Builds the same ask for every patient.
   Runs in the browser; nothing is sent or stored. Rates in the
   cadence form start as example assumptions, not measured averages. */
(function (root) {
  var SMS_LIMIT = 160;
  var BANNED = ["if you were happy", "positive", "5 star", "discount", "free", "reward"];

  var DEFAULTS = {
    practiceName: "Sunny Pine Dental",
    firstName: "Maya",
    reviewLink: "https://g.page/r/ExampleReviewLink",
    channel: "sms",
    tone: "warm",
    includeRecovery: true,
    appointmentsPerWeek: 40,
    askingRatePct: 100,
    responseRatePct: 10,
    weeksPerMonth: 4.33,
    currentCount: 20,
    currentAverage: 4.2,
    targetAverage: 4.6,
    assumedNewStars: 5
  };

  /* Clean integers so a test can assert the formula without binary noise. */
  var SAMPLE_CADENCE = {
    appointmentsPerWeek: 40,
    askingRatePct: 50,
    responseRatePct: 20,
    weeksPerMonth: 4,
    currentCount: 10,
    currentAverage: 4,
    targetAverage: 4.5,
    assumedNewStars: 5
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

  function takeStars(v, label, required) {
    if (!required && (v == null || String(v).trim() === "")) return { value: null };
    var n = readNum(v);
    if (n === null) return { error: "Enter a number for " + label + "." };
    if (n < 1 || n > 5) return { error: label + " must be from 1 to 5." };
    return { value: n };
  }

  function cleanName(v) {
    return String(v == null ? "" : v).replace(/\s+/g, " ").trim();
  }

  function fmtTrim(n) {
    if (n == null || !isFinite(n)) return "";
    var rounded = Math.round(n * 10000) / 10000;
    return rounded.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  }

  function checkLink(raw) {
    var value = String(raw == null ? "" : raw).trim();
    if (!value) {
      return {
        ok: false,
        google: false,
        value: "",
        warning: "Paste a review link that starts with https://."
      };
    }
    if (!/^https:\/\/\S+$/i.test(value)) {
      return {
        ok: false,
        google: false,
        value: value,
        warning: "This is not an https link. Paste a link that starts with https://. No message was generated."
      };
    }
    var google = isGoogleReviewLink(value);
    if (!google) {
      return {
        ok: true,
        google: false,
        value: value,
        warning: "This https link is not a recognized Google review link. Recognized links look like https://g.page/..., https://maps.app.goo.gl/..., or https://search.google.com/local/writereview?placeid=... The messages below still include this link. Check that it opens your review form."
      };
    }
    return { ok: true, google: true, value: value, warning: "" };
  }

  function isGoogleReviewLink(value) {
    var u;
    try {
      u = new URL(value);
    } catch (e) {
      return false;
    }
    if (u.protocol !== "https:") return false;
    var host = u.hostname.toLowerCase();
    var path = u.pathname || "";
    if (host === "g.page" || host === "www.g.page") return path.length > 1 && path !== "/";
    if (host === "maps.app.goo.gl") return path.length > 1 && path !== "/";
    if (host === "search.google.com") {
      var place = u.searchParams.get("placeid");
      return path.replace(/\/+$/, "") === "/local/writereview" && !!place;
    }
    return false;
  }

  function recoveryLine(kind) {
    if (kind === "email") return "If something went wrong, reply to this email or call the office.";
    if (kind === "card") return "If something went wrong, call the office.";
    return "If something went wrong, reply to this message or call the office.";
  }

  function shortSms(first, practice, link, tone, withRecovery) {
    var stop = "Reply STOP to opt out.";
    var extra = "If something went wrong, reply or call the office.";
    var cores = [];
    if (tone === "warm" && first) cores.push("Hi, " + first + " at " + practice + ". Google review:");
    if (first) cores.push(first + " at " + practice + ": Google review");
    cores.push(practice + ": Google review");
    cores.push("Google review:");
    var i, j, useExtra, parts, text;
    for (i = 0; i < cores.length; i++) {
      for (j = 0; j < (withRecovery ? 2 : 1); j++) {
        useExtra = withRecovery && j === 0;
        parts = [cores[i], link];
        if (useExtra) parts.push(extra);
        parts.push(stop);
        text = parts.join(" ");
        if (text.length <= SMS_LIMIT) return { text: text, overLimit: false };
      }
    }
    text = link + " " + stop;
    return { text: text, overLimit: text.length > SMS_LIMIT };
  }

  function longSms(first, practice, link, tone, withRecovery) {
    var who = first ? first + " at " + practice : practice;
    var open = tone === "brief"
      ? who + ". Please leave a Google review. The same link goes to every person we ask."
      : "Hi, it's " + who + ". Please leave a Google review when you have a moment. The same link goes to every person we ask.";
    var lines = [open, "", link];
    if (withRecovery) lines.push("", recoveryLine("sms"));
    lines.push("", "Reply STOP to opt out.");
    return lines.join("\n");
  }

  function emailMessage(first, practice, link, tone, withRecovery) {
    var subject = tone === "brief"
      ? "Google review for " + practice
      : "Please leave a Google review for " + practice;
    var who = first ? "It's " + first + " at " + practice + "." : "It's " + practice + ".";
    var ask = tone === "brief"
      ? who + " Please leave a Google review. The same link goes to every person we ask."
      : "Hello,\n\n" + who + " Please leave a Google review when you have a moment. The same link goes to every person we ask.";
    var lines = [ask, "", link];
    if (withRecovery) lines.push("", recoveryLine("email"));
    lines.push("", "Thank you,", first || practice, practice);
    if (!first) lines.splice(lines.length - 2, 1);
    return { subject: subject, body: lines.join("\n"), text: subject + "\n\n" + lines.join("\n") };
  }

  function cardMessage(first, practice, link, withRecovery) {
    var lines = [
      practice,
      "Please leave a Google review.",
      "The same link goes to every person we ask.",
      "Scan the QR code, or open this link:",
      "",
      link
    ];
    if (withRecovery) lines.push("", recoveryLine("card"));
    if (first) lines.push("", first);
    return lines.join("\n");
  }

  function messagesFor(input, linkValue) {
    var practice = cleanName(input.practiceName) || "the office";
    var first = cleanName(input.firstName);
    var tone = input.tone === "brief" ? "brief" : "warm";
    var recovery = !!input.includeRecovery;
    var link = linkValue;
    var short = shortSms(first, practice, link, tone, recovery);
    var email = emailMessage(first, practice, link, tone, recovery);
    var list = [
      {
        id: "sms-short",
        channel: "sms",
        label: "Short SMS (160 characters or fewer)",
        text: short.text,
        chars: short.text.length,
        overLimit: short.overLimit
      },
      {
        id: "sms-long",
        channel: "sms",
        label: "Longer SMS",
        text: longSms(first, practice, link, tone, recovery),
        chars: null,
        overLimit: false
      },
      {
        id: "email",
        channel: "email",
        label: "Email",
        subject: email.subject,
        text: email.text,
        chars: null,
        overLimit: false
      },
      {
        id: "card",
        channel: "card",
        label: "Printed QR card",
        text: cardMessage(first, practice, link, recovery),
        chars: null,
        overLimit: false
      }
    ];
    var i;
    for (i = 0; i < list.length; i++) list[i].chars = list[i].text.length;
    return list;
  }

  function monthsToTarget(count, current, target, perMonth, assumed) {
    if (!(perMonth > 0)) return { months: null, reason: "none" };
    if (!(count > 0)) return { months: null, reason: "no-history" };
    if (current === target) return { months: 0, reason: "already" };
    if (assumed === current) return { months: null, reason: "flat" };
    if (assumed === target) return { months: null, reason: "approaches" };
    var between = (current < target && target < assumed) || (assumed < target && target < current);
    if (!between) return { months: null, reason: "not-on-path" };
    var months = (count * (target - current)) / (perMonth * (assumed - target));
    if (!(months > 0) || !isFinite(months)) return { months: null, reason: "not-on-path" };
    return { months: months, reason: "ok" };
  }

  function cadence(input) {
    input = input || {};
    var appt = takeCount(input.appointmentsPerWeek, "Appointments per week");
    if (appt.error) return appt;
    var ask = takePct(input.askingRatePct, "Asking rate");
    if (ask.error) return ask;
    var resp = takePct(input.responseRatePct, "Typical response rate");
    if (resp.error) return resp;
    var weeks = takeCount(input.weeksPerMonth, "Weeks in a month");
    if (weeks.error) return weeks;
    var count = takeCount(input.currentCount, "Current review count");
    if (count.error) return count;
    var needAvg = count.value > 0;
    var current = takeStars(input.currentAverage, "Current average", needAvg);
    if (current.error) return current;
    var target = takeStars(input.targetAverage, "Target average", true);
    if (target.error) return target;
    var assumed = takeStars(input.assumedNewStars, "Assumed stars on new reviews", true);
    if (assumed.error) return assumed;

    var perWeek = appt.value * (ask.value / 100) * (resp.value / 100);
    var perMonth = perWeek * weeks.value;
    var solved = monthsToTarget(count.value, current.value, target.value, perMonth, assumed.value);

    var plain = [];
    plain.push(
      "Expected new reviews per month = " + fmtTrim(appt.value) + " appointments a week × " +
      fmtTrim(ask.value) + "% asked × " + fmtTrim(resp.value) + "% who leave a review × " +
      fmtTrim(weeks.value) + " weeks in a month = " + fmtTrim(perMonth) + "."
    );
    plain.push(
      "The asking rate, the response rate, the weeks figure, and the assumed stars on new reviews are example assumptions until you change them. They are not a published average and not a study."
    );
    plain.push(
      "Months to the target average = current review count × (target average − current average) ÷ (new reviews per month × (assumed stars on new reviews − target average))."
    );
    if (solved.reason === "ok") {
      plain.push(
        "That is " + fmtTrim(count.value) + " × (" + fmtTrim(target.value) + " − " + fmtTrim(current.value) +
        ") ÷ (" + fmtTrim(perMonth) + " × (" + fmtTrim(assumed.value) + " − " + fmtTrim(target.value) +
        ")) = " + fmtTrim(solved.months) + " months."
      );
    } else if (solved.reason === "already") {
      plain.push(
        "The current average is already " + fmtTrim(current.value) + ", which matches the target. The formula's month count is 0."
      );
    } else if (solved.reason === "none") {
      plain.push(
        "New reviews per month are 0, so this formula has no month when the average moves."
      );
    } else if (solved.reason === "no-history") {
      plain.push(
        "The current review count is 0, so there is no average to blend yet. The first reviews set the average to whatever people write. Enter a count and a current average once you have them."
      );
    } else if (solved.reason === "flat") {
      plain.push(
        "New reviews assumed at " + fmtTrim(assumed.value) + " stars match the current average, so the average does not move toward a different target."
      );
    } else if (solved.reason === "approaches") {
      plain.push(
        "New reviews assumed at the target of " + fmtTrim(target.value) + " stars pull the current average toward the target. The average gets closer and does not land on it in a finite number of months."
      );
    } else {
      plain.push(
        "The target " + fmtTrim(target.value) + " is not between the current average (" + fmtTrim(current.value) +
        ") and the assumed stars on new reviews (" + fmtTrim(assumed.value) +
        "). New reviews at that assumed value do not carry the average to the target. Change the target or the assumed stars."
      );
    }
    plain.push("The result is arithmetic on the numbers you typed. It is not a forecast of how many people will review the office.");

    return {
      error: "",
      appointmentsPerWeek: appt.value,
      askingRatePct: ask.value,
      responseRatePct: resp.value,
      weeksPerMonth: weeks.value,
      currentCount: count.value,
      currentAverage: current.value,
      targetAverage: target.value,
      assumedNewStars: assumed.value,
      reviewsPerWeek: perWeek,
      reviewsPerMonth: perMonth,
      months: solved.months,
      reason: solved.reason,
      plain: plain
    };
  }

  function normalizeChoice(input) {
    input = input || {};
    var channel = input.channel == null || String(input.channel).trim() === "" ? "sms" : String(input.channel).trim();
    if (channel !== "sms" && channel !== "email" && channel !== "card") {
      return { error: "Choose SMS, email, or an in-office card." };
    }
    var tone = input.tone == null || String(input.tone).trim() === "" ? "warm" : String(input.tone).trim();
    if (tone !== "warm" && tone !== "brief") return { error: "Choose a warm or a brief tone." };
    var recovery = input.includeRecovery;
    if (recovery == null || recovery === "") recovery = true;
    return {
      practiceName: input.practiceName,
      firstName: input.firstName,
      channel: channel,
      tone: tone,
      includeRecovery: !!recovery
    };
  }

  function build(input) {
    input = input || {};
    var choice = normalizeChoice(input);
    if (choice.error) return { error: choice.error, link: checkLink(input.reviewLink), messages: [], cadence: cadence(input) };
    var link = checkLink(input.reviewLink);
    var messages = link.ok ? messagesFor(choice, link.value) : [];
    var i;
    for (i = 0; i < messages.length; i++) {
      messages[i].primary = messages[i].channel === choice.channel;
    }
    return {
      error: "",
      link: link,
      channel: choice.channel,
      tone: choice.tone,
      includeRecovery: choice.includeRecovery,
      practiceName: cleanName(choice.practiceName) || "the office",
      firstName: cleanName(choice.firstName),
      messages: messages,
      cadence: cadence(input)
    };
  }

  var api = {
    SMS_LIMIT: SMS_LIMIT,
    BANNED: BANNED,
    DEFAULTS: DEFAULTS,
    SAMPLE_CADENCE: SAMPLE_CADENCE,
    checkLink: checkLink,
    cadence: cadence,
    monthsToTarget: monthsToTarget,
    build: build,
    fmtTrim: fmtTrim
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KIT = api;
})(this);
