/* AI visibility prompt test. The user runs the prompts and pastes answers.
   This file only scores that text. Nothing is sent or stored. */
(function (root) {
  var ASSISTANTS = [
    { id: "chatgpt", name: "ChatGPT" },
    { id: "gemini", name: "Gemini" },
    { id: "perplexity", name: "Perplexity" },
    { id: "claude", name: "Claude" }
  ];

  var FIXES = [
    {
      id: "gbp",
      title: "Google Business Profile complete, including hours",
      detail: "Claim the profile, set the primary category to Dentist or the real specialty, and make the hours match the door, including Saturday and holidays. Assistants repeat the hours they can find."
    },
    {
      id: "reviews",
      title: "Review count and recency",
      detail: "Keep a steady flow of Google reviews and reply without confirming that anyone is a patient. This test does not claim a review count causes a recommendation."
    },
    {
      id: "nap",
      title: "NAP consistency",
      detail: "Use the same clinic name, street address, and phone number on the website, the Google profile, and other directories. If an answer shows a different phone number, check for an old listing."
    },
    {
      id: "schema",
      title: "Dentist schema on the website",
      detail: "Add schema.org Dentist markup with the name, url, telephone, address, and opening hours, so the domain is attached to the facts."
    },
    {
      id: "servicePages",
      title: "A page for each service people ask about",
      detail: "Publish a short page for emergency visits, new patients, aligners or Invisalign if you offer them, and insurance or payment. An assistant can only quote a service that has a page."
    },
    {
      id: "listings",
      title: "Third-party listings",
      detail: "Check the directories patients and assistants both see, including Google, the insurance directory, and the local dental society. Use the same name, phone, and hours, and remove old addresses."
    }
  ];

  var DISCLAIMER = "Results vary by run, date, and location. This is a sample of the answers you pasted, not a ranking and not a guarantee.";

  var DAY_RE = /\b(sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/gi;
  var DAY_ORDER = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var DAY_LABEL = {
    sun: "Sunday",
    mon: "Monday",
    tue: "Tuesday",
    wed: "Wednesday",
    thu: "Thursday",
    fri: "Friday",
    sat: "Saturday"
  };
  var CLOCK = "(\\d{1,2})(?::(\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?";
  var RANGE_RE = new RegExp(CLOCK + "\\s*(?:-|to)\\s*" + CLOCK, "i");
  var PHONE_RE = /(?:\+?1[\s.\-]?)?(?:\(\d{3}\)[\s.\-]?|\d{3}[\s.\-])\d{3}[\s.\-]\d{4}/g;

  function squash(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function fold(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/ +/g, " ")
      .trim();
  }

  function escapeRe(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function dedupe(list) {
    var out = [];
    var seen = {};
    list.forEach(function (name) {
      var key = name.toLowerCase();
      if (!name || seen[key]) return;
      seen[key] = 1;
      out.push(name);
    });
    return out;
  }

  function parseNames(value) {
    var parts;
    if (value == null) return [];
    if (Array.isArray(value)) parts = value.map(squash);
    else parts = String(value).split(/[\n,;]+/).map(squash);
    return dedupe(parts.filter(function (name) {
      return name.length >= 2 && name.length <= 80;
    }));
  }

  function hostOf(value) {
    var s = squash(value).toLowerCase();
    if (!s) return "";
    s = s.replace(/^https?:\/\//, "").replace(/^www\./, "");
    s = s.split("/")[0].split("?")[0].split("#")[0];
    if (s.indexOf(".") < 0 || s.length < 4) return "";
    return s;
  }

  function digits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function assistantById(id) {
    for (var i = 0; i < ASSISTANTS.length; i++) {
      if (ASSISTANTS[i].id === id) return ASSISTANTS[i];
    }
    return null;
  }

  function assistantId(value) {
    var s = squash(value).toLowerCase();
    if (!s) return "";
    for (var i = 0; i < ASSISTANTS.length; i++) {
      if (ASSISTANTS[i].id === s || ASSISTANTS[i].name.toLowerCase() === s) return ASSISTANTS[i].id;
    }
    return "";
  }

  function blankToken(value, token) {
    var text = squash(value);
    return text || token;
  }

  function prompts(input) {
    input = input || {};
    var city = blankToken(input.city, "{city}");
    var neighborhood = blankToken(input.neighborhood, "{neighborhood}");
    var insurance = blankToken(input.insurance, "{insurance}");
    var clinic = blankToken(input.clinicName, "{clinic}");
    return [
      { id: "best", label: "Best dentist", text: "best dentist in " + city },
      { id: "emergency", label: "Saturday emergency", text: "emergency dentist open Saturday in " + city },
      { id: "new-patients", label: "Accepting new patients", text: "dentist accepting new patients " + city },
      { id: "invisalign", label: "Invisalign", text: "invisalign in " + city },
      { id: "reviews", label: "Clinic reviews", text: clinic + " reviews" },
      { id: "insurance", label: "Insurance nearby", text: "dentist near " + neighborhood + " that takes " + insurance }
    ];
  }

  function phrasePattern(phrase) {
    var parts = fold(phrase).split(" ").filter(Boolean);
    if (!parts.length) return "";
    return "(?:^|[^a-z0-9])(" + parts.map(escapeRe).join("[^a-z0-9]+") + ")(?=[^a-z0-9]|$)";
  }

  function findPhraseFrom(text, phrase, from) {
    var pattern = phrasePattern(phrase);
    if (!pattern) return null;
    var re = new RegExp(pattern, "gi");
    var source = String(text || "");
    if (from) {
      source = source.slice(from);
      var match = re.exec(source);
      if (!match) return null;
      var start = from + match.index + match[0].length - match[1].length;
      return { start: start, end: from + match.index + match[0].length, match: match[1] };
    }
    var m = re.exec(source);
    if (!m) return null;
    return { start: m.index + m[0].length - m[1].length, end: m.index + m[0].length, match: m[1] };
  }

  function allPhrases(text, phrase) {
    var spans = [];
    var from = 0;
    var source = String(text || "");
    while (from < source.length) {
      var hit = findPhraseFrom(source, phrase, from);
      if (!hit) break;
      spans.push(hit);
      from = hit.start + 1;
    }
    return spans;
  }

  function overlaps(span, spans) {
    return spans.some(function (other) {
      return span.start < other.end && other.start < span.end;
    });
  }

  function firstOutside(text, phrase, blocked) {
    var from = 0;
    var source = String(text || "");
    while (from < source.length) {
      var hit = findPhraseFrom(source, phrase, from);
      if (!hit) return null;
      if (!overlaps(hit, blocked)) return hit;
      from = hit.start + 1;
    }
    return null;
  }

  function canonDay(word) {
    var w = String(word || "").toLowerCase();
    if (w === "sun" || /^sundays?$/.test(w)) return "sun";
    if (w === "mon" || /^mondays?$/.test(w)) return "mon";
    if (w === "tue" || w === "tues" || /^tuesdays?$/.test(w)) return "tue";
    if (w === "wed" || /^wednesdays?$/.test(w)) return "wed";
    if (w === "thu" || w === "thur" || w === "thurs" || /^thursdays?$/.test(w)) return "thu";
    if (w === "fri" || /^fridays?$/.test(w)) return "fri";
    if (w === "sat" || /^saturdays?$/.test(w)) return "sat";
    return "";
  }

  function expandDays(startId, endId) {
    var a = DAY_ORDER.indexOf(startId);
    var b = DAY_ORDER.indexOf(endId);
    if (a < 0 || b < 0) return [];
    var out = [];
    if (a <= b) {
      for (var i = a; i <= b; i++) out.push(DAY_ORDER[i]);
    } else {
      for (var i = a; i < DAY_ORDER.length; i++) out.push(DAY_ORDER[i]);
      for (var j = 0; j <= b; j++) out.push(DAY_ORDER[j]);
    }
    return out;
  }

  function dayTokens(text) {
    var out = [];
    var re = new RegExp(DAY_RE.source, "gi");
    var match;
    while ((match = re.exec(text))) {
      var id = canonDay(match[1]);
      if (!id) continue;
      out.push({ id: id, start: match.index, end: match.index + match[1].length });
    }
    return out;
  }

  function connectorKind(mid) {
    var t = String(mid || "").trim().toLowerCase();
    if (t === "-" || t === "to" || t === "through") return "range";
    if (t === "and" || t === "&" || t === "," || t === "") return "list";
    if (/^,\s*and$/.test(t)) return "list";
    return "";
  }

  function toMinutes(hourText, minuteText, ap) {
    var hour = parseInt(hourText, 10);
    var minute = minuteText ? parseInt(minuteText, 10) : 0;
    if (!isFinite(hour) || !isFinite(minute) || minute > 59 || hour > 24) return null;
    var marker = String(ap || "").replace(/\./g, "").toLowerCase();
    if (marker) {
      var pm = marker.charAt(0) === "p";
      if (hour === 12) hour = pm ? 12 : 0;
      else if (pm && hour < 12) hour += 12;
    }
    if (hour === 24 && minute === 0) return 24 * 60;
    if (hour > 23) return null;
    return hour * 60 + minute;
  }

  function parseTimeRange(str) {
    var match = RANGE_RE.exec(String(str || ""));
    if (!match) return null;
    var startAp = match[3] || "";
    var endAp = match[6] || "";
    if (!startAp && endAp) {
      var startHour = parseInt(match[1], 10);
      var endMarker = endAp.replace(/\./g, "").toLowerCase();
      if (endMarker.charAt(0) === "p" && startHour >= 1 && startHour <= 11) startAp = "am";
      if (endMarker.charAt(0) === "a") startAp = "am";
    }
    if (!endAp && startAp) endAp = startAp;
    if (!startAp && !endAp) {
      var sh = parseInt(match[1], 10);
      var eh = parseInt(match[4], 10);
      if (sh <= 12 && eh <= 12 && eh < sh) {
        startAp = "am";
        endAp = "pm";
      }
    }
    var start = toMinutes(match[1], match[2], startAp);
    var end = toMinutes(match[4], match[5], endAp);
    if (start == null || end == null) return null;
    return { start: start, end: end };
  }

  function statusNear(before, after) {
    var afterCut = String(after || "").split(/[,.;\n]/)[0];
    var beforeBits = String(before || "").split(/[,.;\n]/);
    var beforeCut = beforeBits[beforeBits.length - 1] || "";
    var times = parseTimeRange(afterCut);
    if (times) return { closed: false, start: times.start, end: times.end };
    if (/\bclosed\b/i.test(afterCut) || /\bclosed\b/i.test(beforeCut)) {
      return { closed: true, start: null, end: null };
    }
    if (/\bopen\b/i.test(afterCut) || /\bopen\b/i.test(beforeCut)) {
      return { closed: false, start: null, end: null };
    }
    return null;
  }

  function parseSchedule(text) {
    var src = String(text || "").replace(/[–—]/g, "-");
    var schedule = {};
    var tokens = dayTokens(src);
    if (!tokens.length) return schedule;
    var groups = [];
    var current = null;
    function closeGroup() {
      if (current) groups.push(current);
      current = null;
    }
    tokens.forEach(function (token) {
      if (!current) {
        current = { days: [token.id], start: token.start, end: token.end };
        return;
      }
      var kind = connectorKind(src.slice(current.end, token.start));
      if (!kind) {
        closeGroup();
        current = { days: [token.id], start: token.start, end: token.end };
        return;
      }
      if (kind === "range") {
        expandDays(current.days[current.days.length - 1], token.id).forEach(function (day) {
          if (current.days.indexOf(day) < 0) current.days.push(day);
        });
      } else if (current.days.indexOf(token.id) < 0) {
        current.days.push(token.id);
      }
      current.end = token.end;
    });
    closeGroup();
    groups.forEach(function (group) {
      var before = src.slice(Math.max(0, group.start - 24), group.start);
      var after = src.slice(group.end, group.end + 48);
      var status = statusNear(before, after);
      if (!status) return;
      group.days.forEach(function (day) {
        schedule[day] = { closed: status.closed, start: status.start, end: status.end };
      });
    });
    return schedule;
  }

  function hoursNotes(correctText, windowText) {
    var correct = parseSchedule(correctText);
    var said = parseSchedule(windowText);
    var notes = [];
    Object.keys(said).forEach(function (day) {
      if (!correct[day]) return;
      var expected = correct[day];
      var actual = said[day];
      var label = DAY_LABEL[day] || day;
      if (expected.closed && !actual.closed) {
        notes.push(label + " is closed in the hours you entered, and this answer describes it as open.");
      } else if (!expected.closed && actual.closed) {
        notes.push(label + " is open in the hours you entered, and this answer describes it as closed.");
      } else if (!expected.closed && !actual.closed && expected.start != null && actual.start != null &&
        (expected.start !== actual.start || expected.end !== actual.end)) {
        notes.push(label + " hours in this answer do not match the hours you entered.");
      }
    });
    return notes;
  }

  function phonesIn(text) {
    var found = [];
    var re = new RegExp(PHONE_RE.source, "g");
    var match;
    var source = String(text || "");
    while ((match = re.exec(source))) found.push(match[0]);
    return found;
  }

  function samePhone(a, b) {
    var left = digits(a);
    var right = digits(b);
    if (left.length < 10 || right.length < 10) return false;
    return left.slice(-10) === right.slice(-10);
  }

  function clinicNeedles(clinicName, variants, domain) {
    var needles = [];
    if (clinicName.length >= 2) needles.push(clinicName);
    variants.forEach(function (variant) {
      if (variant.length >= 2) needles.push(variant);
    });
    if (domain) needles.push(domain);
    return needles;
  }

  function collectSpans(text, phrases) {
    var spans = [];
    phrases.forEach(function (phrase) {
      allPhrases(text, phrase).forEach(function (span) {
        spans.push(span);
      });
    });
    return spans;
  }

  function cutCompetitors(line, aliases, competitors) {
    var clinicAt = -1;
    aliases.forEach(function (phrase) {
      var hit = findPhraseFrom(line, phrase, 0);
      if (hit && (clinicAt < 0 || hit.start < clinicAt)) clinicAt = hit.start;
    });
    if (clinicAt < 0) return line;
    var competitorAt = -1;
    competitors.forEach(function (phrase) {
      var from = 0;
      while (from < line.length) {
        var hit = findPhraseFrom(line, phrase, from);
        if (!hit) break;
        if (hit.start !== clinicAt && (competitorAt < 0 || hit.start < competitorAt) && hit.start > clinicAt) {
          competitorAt = hit.start;
          break;
        }
        if (hit.start < clinicAt && competitorAt < 0) {
          /* competitor earlier: keep searching after the clinic */
        }
        from = hit.start + 1;
        if (hit.start > clinicAt && (competitorAt < 0 || hit.start < competitorAt)) competitorAt = hit.start;
      }
    });
    if (competitorAt > clinicAt) return line.slice(clinicAt, competitorAt);
    return line.slice(clinicAt);
  }

  function mentionsDayOrPhone(text) {
    return /\b(?:sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/i.test(text) ||
      /(?:\+?1[\s.\-]?)?(?:\(\d{3}\)[\s.\-]?|\d{3}[\s.\-])\d{3}[\s.\-]\d{4}/.test(text);
  }

  function clinicWindows(answer, aliases, competitors) {
    var lines = String(answer || "").split(/\n/);
    var chunks = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var aboutClinic = aliases.some(function (phrase) { return !!findPhraseFrom(line, phrase, 0); });
      if (!aboutClinic) continue;
      chunks.push(cutCompetitors(line, aliases, competitors));
      var next = lines[i + 1] || "";
      var nextIsItem = /^\s*(?:\*\*)?\d{1,2}[.)]\s+/.test(next);
      var nextHasCompetitor = competitors.some(function (phrase) { return !!findPhraseFrom(next, phrase, 0); });
      if (next && !nextIsItem && !nextHasCompetitor && mentionsDayOrPhone(next)) chunks.push(next);
    }
    return chunks.join("\n");
  }

  function numberedPosition(text, aliases) {
    var re = /(?:^|\n)\s*(?:\*\*|__)?(\d{1,2})[.)]\s+([^\n]+)/g;
    var match;
    var first = null;
    while ((match = re.exec(String(text || "")))) {
      var itemText = match[2];
      var hit = aliases.some(function (phrase) { return !!findPhraseFrom(itemText, phrase, 0); });
      if (hit) {
        first = { position: parseInt(match[1], 10), listNumber: parseInt(match[1], 10) };
        break;
      }
    }
    return first;
  }

  function scoreAnswer(row, ctx) {
    var text = String(row.text || "");
    var blank = squash(text) === "";
    var base = {
      assistant: row.assistant,
      assistantName: assistantById(row.assistant).name,
      promptId: row.promptId,
      prompt: row.prompt,
      empty: blank,
      mentioned: false,
      matchedOn: "",
      matchedText: "",
      position: null,
      positionMethod: "",
      listNumber: null,
      competitors: [],
      competitorCount: 0,
      citesDomain: false,
      wrongHours: false,
      wrongPhone: false,
      hoursNotes: [],
      phoneNotes: []
    };
    if (blank) return base;

    var nameHit = ctx.clinicName.length >= 2 ? findPhraseFrom(text, ctx.clinicName, 0) : null;
    var variantHit = null;
    var variantText = "";
    ctx.variants.forEach(function (variant) {
      var hit = findPhraseFrom(text, variant, 0);
      if (hit && (!variantHit || hit.start < variantHit.start)) {
        variantHit = hit;
        variantText = variant;
      }
    });
    var domainHit = ctx.domain ? findPhraseFrom(text, ctx.domain, 0) : null;
    base.citesDomain = !!domainHit;
    if (nameHit) {
      base.mentioned = true;
      base.matchedOn = "name";
      base.matchedText = ctx.clinicName;
    } else if (variantHit) {
      base.mentioned = true;
      base.matchedOn = "variant";
      base.matchedText = variantText;
    } else if (domainHit) {
      base.mentioned = true;
      base.matchedOn = "domain";
      base.matchedText = ctx.domain;
    }

    var clinicSpans = collectSpans(text, ctx.aliases);
    var competitorNames = [];
    ctx.competitors.forEach(function (name) {
      if (firstOutside(text, name, clinicSpans)) competitorNames.push(name);
    });
    base.competitors = competitorNames;
    base.competitorCount = competitorNames.length;

    if (base.mentioned) {
      var listed = numberedPosition(text, ctx.aliases);
      if (listed) {
        base.position = listed.position;
        base.listNumber = listed.listNumber;
        base.positionMethod = "numbered-list";
      } else {
        var clinicAt = -1;
        clinicSpans.forEach(function (span) {
          if (clinicAt < 0 || span.start < clinicAt) clinicAt = span.start;
        });
        var before = 0;
        ctx.competitors.forEach(function (name) {
          var hit = firstOutside(text, name, clinicSpans);
          if (hit && clinicAt >= 0 && hit.start < clinicAt) before++;
        });
        base.position = before + 1;
        base.positionMethod = "mention-order";
      }
    }

    if (base.mentioned && ctx.hours) {
      var notes = hoursNotes(ctx.hours, clinicWindows(text, ctx.aliases, ctx.competitors));
      base.hoursNotes = notes;
      base.wrongHours = notes.length > 0;
    }
    if (base.mentioned && ctx.phoneReady) {
      var windowText = clinicWindows(text, ctx.aliases, ctx.competitors);
      var wrong = phonesIn(windowText).filter(function (phone) { return !samePhone(phone, ctx.phone); });
      if (wrong.length) {
        base.wrongPhone = true;
        base.phoneNotes = ["This answer includes a phone number that does not match the one you entered."];
      }
    }
    return base;
  }

  function collectAnswers(input, promptList) {
    var rows = [];
    var grouped = input.answersByAssistant;
    if (grouped && typeof grouped === "object" && !Array.isArray(grouped)) {
      ASSISTANTS.forEach(function (assistant) {
        var list = null;
        if (Object.prototype.hasOwnProperty.call(grouped, assistant.id)) list = grouped[assistant.id];
        else if (Object.prototype.hasOwnProperty.call(grouped, assistant.name)) list = grouped[assistant.name];
        if (list == null) return;
        if (!Array.isArray(list)) list = [];
        for (var i = 0; i < promptList.length; i++) {
          rows.push({
            assistant: assistant.id,
            promptId: promptList[i].id,
            prompt: promptList[i].text,
            text: list[i] == null ? "" : String(list[i])
          });
        }
      });
      return rows;
    }
    if (Array.isArray(input.answers)) {
      input.answers.forEach(function (row) {
        if (!row || typeof row !== "object") return;
        var id = assistantId(row.assistant);
        if (!id) return;
        var promptId = squash(row.promptId);
        var promptText = squash(row.prompt);
        promptList.forEach(function (item) {
          if (item.id === promptId) promptText = item.text;
        });
        rows.push({
          assistant: id,
          promptId: promptId,
          prompt: promptText,
          text: row.text == null ? "" : String(row.text)
        });
      });
    }
    return rows;
  }

  function formatPct(ratio) {
    if (ratio == null || !isFinite(ratio)) return "";
    var rounded = Math.round(ratio * 1000) / 10;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded)) + "%";
    return rounded.toFixed(1) + "%";
  }

  function rate(part, whole) {
    if (!whole) return null;
    return part / whole;
  }

  function fixById(id) {
    for (var i = 0; i < FIXES.length; i++) {
      if (FIXES[i].id === id) return FIXES[i];
    }
    return null;
  }

  function pickFixes(signals) {
    var picked = [];
    function add(id, reason) {
      if (picked.length >= 3) return;
      if (picked.some(function (item) { return item.id === id; })) return;
      var fix = fixById(id);
      picked.push({ id: fix.id, title: fix.title, detail: fix.detail, reason: reason });
    }
    if (!signals.hasAnswers) {
      add("gbp", "No answers pasted yet. Start with a complete Google Business Profile and hours.");
      add("reviews", "No answers pasted yet. Review count and recency are the usual next check.");
      add("nap", "No answers pasted yet. Make the name, address, and phone match everywhere.");
      return picked;
    }
    if (signals.wrongHours) add("gbp", "An answer gave hours that do not match the hours you entered.");
    if (signals.wrongPhone) add("nap", "An answer gave a phone number that does not match the number you entered.");
    if (signals.mentionRate != null && signals.mentionRate < 0.5) {
      add("gbp", "The clinic was named in fewer than half of the pasted answers.");
      add("reviews", "The clinic was named in fewer than half of the pasted answers.");
      add("servicePages", "The clinic was named in fewer than half of the pasted answers.");
    }
    if (signals.shareOfVoice != null && signals.shareOfVoice < 0.5) {
      add("reviews", "Competitors were named more often than the clinic in this sample.");
      add("listings", "Competitors were named more often than the clinic in this sample.");
    }
    if (signals.mentionRate != null && signals.mentionRate >= 0.5 &&
      signals.domainCitationRate != null && signals.domainCitationRate < signals.mentionRate) {
      add("schema", "The clinic was named, and the website domain was cited less often than the name.");
      add("servicePages", "The clinic was named, and the website domain was cited less often than the name.");
    }
    if (signals.averagePosition != null && signals.averagePosition > 2) {
      add("reviews", "When the clinic was named, it tended to come after other businesses.");
      add("listings", "When the clinic was named, it tended to come after other businesses.");
    }
    var fillReason = picked.length === 0
      ? "Nothing in this sample pointed at a specific gap. Keep these current."
      : "Next item on the fixed checklist.";
    FIXES.forEach(function (fix) { add(fix.id, fillReason); });
    return picked;
  }

  function buildSummary(result) {
    var lines = [DISCLAIMER, "", "AI visibility prompt test: " + (result.clinicName || result.domain || "Clinic")];
    if (result.error) {
      lines.push(result.error);
      return lines.join("\n");
    }
    if (!result.pasted) {
      lines.push("No answers pasted yet. Empty boxes are skipped.");
      lines.push("Share of voice was not calculated.");
    } else {
      lines.push("Answers pasted: " + result.pasted + ".");
      lines.push("Mention rate: " + result.mentioned + "/" + result.pasted + " (" + formatPct(result.mentionRate) + "). One count per pasted answer.");
      result.assistants.forEach(function (assistant) {
        if (!assistant.pasted) lines.push(assistant.name + ": no answers pasted.");
        else lines.push(assistant.name + ": " + assistant.mentioned + "/" + assistant.pasted + " (" + formatPct(assistant.mentionRate) + ").");
      });
      if (!result.competitors.length) {
        lines.push("Share of voice was not calculated because no competitor names were entered.");
      } else if (result.shareOfVoice == null) {
        lines.push("Share of voice was not calculated. None of the named businesses appeared in the pasted answers.");
      } else {
        lines.push(
          "Share of voice: " + result.clinicHits + " / (" + result.clinicHits + " + " + result.competitorHits + ") = " +
          formatPct(result.shareOfVoice) + ". The clinic counts once per pasted answer. Each competitor counts once per answer."
        );
      }
      if (result.domain) {
        lines.push("Answers citing " + result.domain + ": " + result.domainCitations + "/" + result.pasted + ".");
      }
      if (result.hours) lines.push("Answers with hours that do not match what you entered: " + result.wrongHoursCount + ".");
      if (result.phoneReady) lines.push("Answers with a different phone number: " + result.wrongPhoneCount + ".");
      if (result.competitorsTruncated) lines.push("Only the first 3 competitor names are counted.");
      lines.push("", "Per answer:");
      result.answers.forEach(function (answer) {
        if (answer.empty) return;
        var bits = [answer.assistantName + " / " + (answer.prompt || answer.promptId) + ": "];
        if (!answer.mentioned) bits.push("clinic not mentioned");
        else {
          bits.push("mentioned (" + answer.matchedOn + (answer.matchedText ? ": " + answer.matchedText : "") + ")");
          if (answer.position != null) {
            bits.push(", position " + answer.position + " (" + answer.positionMethod + ")");
          }
        }
        if (answer.competitors.length) bits.push(". Competitors: " + answer.competitors.join(", "));
        bits.push(". Domain " + (answer.citesDomain ? "cited" : "not cited"));
        if (answer.wrongHours) bits.push(". Hours do not match");
        if (answer.wrongPhone) bits.push(". Phone does not match");
        lines.push(bits.join(""));
      });
    }
    lines.push("", "3 fixes:");
    result.fixes.forEach(function (fix, index) {
      lines.push((index + 1) + ". " + fix.title + ". " + fix.reason + " " + fix.detail);
    });
    lines.push("", "Educational information only, not legal, medical, marketing, or financial advice.");
    lines.push("https://akiba-labs.github.io/ai-visibility-test/");
    return lines.join("\n");
  }

  function emptyFixes() {
    return pickFixes({ hasAnswers: false });
  }

  function score(input) {
    input = input || {};
    var clinicName = squash(input.clinicName);
    var variants = parseNames(input.variants).filter(function (variant) {
      return variant.toLowerCase() !== clinicName.toLowerCase();
    });
    var domain = hostOf(input.domain);
    var competitors = parseNames(input.competitors).filter(function (name) {
      var key = name.toLowerCase();
      if (clinicName && key === clinicName.toLowerCase()) return false;
      return !variants.some(function (variant) { return variant.toLowerCase() === key; });
    });
    var competitorsTruncated = competitors.length > 3;
    if (competitorsTruncated) competitors = competitors.slice(0, 3);
    var hours = squash(input.hours);
    var phone = squash(input.phone);
    var phoneDigits = digits(phone);
    var phoneReady = phoneDigits.length >= 10;
    var promptList = prompts(input);
    var identity = (clinicName.length >= 2) || !!domain || variants.length > 0;

    var result = {
      error: "",
      empty: true,
      clinicName: clinicName,
      variants: variants,
      domain: domain,
      competitors: competitors,
      competitorsTruncated: competitorsTruncated,
      hours: hours,
      phoneReady: phoneReady,
      prompts: promptList,
      answers: [],
      assistants: [],
      pasted: 0,
      mentioned: 0,
      mentionRate: null,
      domainCitations: 0,
      domainCitationRate: null,
      clinicHits: 0,
      competitorHits: 0,
      shareOfVoice: null,
      competitorCounts: {},
      wrongHoursCount: 0,
      wrongPhoneCount: 0,
      averagePosition: null,
      fixes: emptyFixes(),
      disclaimer: DISCLAIMER,
      summary: ""
    };

    if (!identity) {
      result.error = clinicName.length === 1
        ? "Enter at least two characters of the clinic name, or a website domain."
        : "Enter a clinic name, a name variant, or a website domain.";
      result.summary = buildSummary(result);
      return result;
    }

    var ctx = {
      clinicName: clinicName,
      variants: variants,
      domain: domain,
      competitors: competitors,
      aliases: clinicNeedles(clinicName, variants, domain),
      hours: hours,
      phone: phone,
      phoneReady: phoneReady
    };
    var rows = collectAnswers(input, promptList).map(function (row) {
      return scoreAnswer(row, ctx);
    });
    result.answers = rows;
    var pasted = rows.filter(function (row) { return !row.empty; });
    result.pasted = pasted.length;
    result.empty = pasted.length === 0;
    result.mentioned = pasted.filter(function (row) { return row.mentioned; }).length;
    result.mentionRate = rate(result.mentioned, result.pasted);
    result.domainCitations = pasted.filter(function (row) { return row.citesDomain; }).length;
    result.domainCitationRate = rate(result.domainCitations, result.pasted);
    result.clinicHits = result.mentioned;
    result.competitorHits = pasted.reduce(function (sum, row) { return sum + row.competitorCount; }, 0);
    if (competitors.length && (result.clinicHits + result.competitorHits) > 0) {
      result.shareOfVoice = result.clinicHits / (result.clinicHits + result.competitorHits);
    }
    pasted.forEach(function (row) {
      row.competitors.forEach(function (name) {
        result.competitorCounts[name] = (result.competitorCounts[name] || 0) + 1;
      });
      if (row.wrongHours) result.wrongHoursCount++;
      if (row.wrongPhone) result.wrongPhoneCount++;
    });
    var positions = pasted.filter(function (row) {
      return row.mentioned && row.position != null;
    }).map(function (row) { return row.position; });
    if (positions.length) {
      result.averagePosition = positions.reduce(function (sum, n) { return sum + n; }, 0) / positions.length;
    }

    var byAssistant = {};
    ASSISTANTS.forEach(function (assistant) { byAssistant[assistant.id] = []; });
    rows.forEach(function (row) {
      if (byAssistant[row.assistant]) byAssistant[row.assistant].push(row);
    });
    ASSISTANTS.forEach(function (assistant) {
      var list = byAssistant[assistant.id];
      if (!list.length) return;
      var assistantPasted = list.filter(function (row) { return !row.empty; });
      var assistantMentioned = assistantPasted.filter(function (row) { return row.mentioned; }).length;
      var assistantClinicHits = assistantMentioned;
      var assistantCompetitorHits = assistantPasted.reduce(function (sum, row) { return sum + row.competitorCount; }, 0);
      var assistantShare = null;
      if (competitors.length && (assistantClinicHits + assistantCompetitorHits) > 0) {
        assistantShare = assistantClinicHits / (assistantClinicHits + assistantCompetitorHits);
      }
      result.assistants.push({
        id: assistant.id,
        name: assistant.name,
        pasted: assistantPasted.length,
        mentioned: assistantMentioned,
        mentionRate: rate(assistantMentioned, assistantPasted.length),
        domainCitations: assistantPasted.filter(function (row) { return row.citesDomain; }).length,
        clinicHits: assistantClinicHits,
        competitorHits: assistantCompetitorHits,
        shareOfVoice: assistantShare
      });
    });

    result.fixes = pickFixes({
      hasAnswers: result.pasted > 0,
      wrongHours: result.wrongHoursCount > 0,
      wrongPhone: result.wrongPhoneCount > 0,
      mentionRate: result.mentionRate,
      domainCitationRate: result.domainCitationRate,
      shareOfVoice: result.shareOfVoice,
      averagePosition: result.averagePosition
    });
    result.summary = buildSummary(result);
    return result;
  }

  var api = {
    ASSISTANTS: ASSISTANTS,
    FIXES: FIXES,
    DISCLAIMER: DISCLAIMER,
    prompts: prompts,
    score: score,
    parseSchedule: parseSchedule,
    formatPct: formatPct
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AIV = api;
})(this);
