/* Overseas dependent deduction (国外扶養控除) fact check.
   Client-side only. Amounts below are the ones stated on NTA pages cited in index.html.
   Run: node overseas-dependent-deduction/test_rules.js */
(function (root) {
  var REMITTANCE_YEN = 380000;

  var DOCS = {
    kinship: "親族関係書類 (proof of the family relationship). Add a Japanese translation if the document is not in Japanese.",
    remittance: "送金関係書類 (proof you paid this person's living or education costs, as needed, to this person). Add a Japanese translation if the document is not in Japanese.",
    study: "留学ビザ等書類 (a foreign student-visa or residence-card equivalent showing they left Japan to study). Add a Japanese translation if it is not in Japanese.",
    remittance380: "38万円送金書類 (remittance documents showing this year's living or education payments to this person total at least 380,000 yen). Add a Japanese translation if they are not in Japanese."
  };

  var REL = {
    parent: "parent",
    child: "child",
    sibling: "sibling",
    grandparent: "grandparent",
    grandchild: "grandchild",
    other: "other relative",
    spouse: "spouse",
    "not-relative": "not a relative"
  };

  function parseAmount(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === "string" && v.trim() === "") return null;
    var n = typeof v === "number" ? v : Number(v);
    if (!isFinite(n)) return null;
    return n;
  }

  function isWholeYen(n) {
    return typeof n === "number" && isFinite(n) && Math.floor(n) === n;
  }

  function uniq(list) {
    var out = [];
    list.forEach(function (item) {
      if (item && out.indexOf(item) < 0) out.push(item);
    });
    return out;
  }

  function yen(n) {
    return n.toLocaleString("en-US");
  }

  function result(status, reason, documents) {
    return { status: status, reason: reason, documents: uniq(documents) };
  }

  var INCOME_NOTE = " This checker does not test the relative's own income or whether you share living costs in the legal sense. National Tax Agency No.1180 also requires both. On that page the total-income ceiling is 580,000 yen (480,000 yen for 2020 through 2024), and the page notes that the ceiling applying to 2026 income, in force from 1 December 2026, is 620,000 yen or less.";

  var NOT_A_WIPE = " A deduction that is allowed subtracts a statutory amount from income. It does not set income tax or resident tax to zero.";

  function check(input) {
    input = input || {};
    var age = parseAmount(input.age);
    var remit = parseAmount(input.remittance);
    var rel = input.relationship;
    var student = input.student === true || input.student === "yes";
    var disabled = input.disabled === true || input.disabled === "yes";
    var abroad = input.abroad;

    if (!isWholeYen(age) || age < 0 || age > 130 || !isWholeYen(remit) || remit < 0) {
      return result(
        "CHECK DOCUMENTS",
        "Enter the relative's age on 31 December as a whole number, and this year's remittance from you as a whole number of yen (use 0 if you sent nothing).",
        []
      );
    }
    if (!REL[rel]) {
      return result("CHECK DOCUMENTS", "Choose how this person is related to you.", []);
    }
    if (abroad !== true && abroad !== false && abroad !== "yes" && abroad !== "no") {
      return result("CHECK DOCUMENTS", "Say whether this person lives outside Japan.", []);
    }
    abroad = abroad === true || abroad === "yes";

    if (rel === "not-relative") {
      return result(
        "NOT ELIGIBLE",
        "The dependent deduction is for a relative other than a spouse (within the 6th degree by blood or the 3rd by marriage), or for certain children or older people placed in your care by a prefecture or municipality. A friend, partner, or housemate who is not your relative does not qualify.",
        []
      );
    }

    if (rel === "spouse") {
      return result(
        "CHECK DOCUMENTS",
        "A spouse is not a dependent (扶養親族) for the dependent deduction. Spouse deduction and the special spouse deduction are separate rules, and the 2023 age limit for relatives aged 30 to 69 is a dependent-deduction rule. If your spouse lives abroad, the National Tax Agency still requires 親族関係書類 and 送金関係書類, with a Japanese translation when the document is not in Japanese. This checker does not decide spouse deductions.",
        [DOCS.kinship, DOCS.remittance]
      );
    }

    if (age < 16) {
      return result(
        "NOT ELIGIBLE",
        "Income-tax dependent deduction is for a dependent who is 16 or older on 31 December. Age " + age + " is under 16, whether they live in Japan or abroad. A child under 16 can still be written on the resident-tax part of the year-end form. That line is not this deduction.",
        []
      );
    }

    if (!abroad) {
      var kin = rel === "other"
        ? " Confirm they are within the 6th degree by blood or the 3rd by marriage."
        : "";
      return result(
        "CHECK DOCUMENTS",
        "This person lives in Japan, so the overseas age limit and the overseas document set do not decide the claim. Ordinary dependent rules still apply: age 16 or older on 31 December, a relative other than a spouse, shared livelihood, and the income ceiling on National Tax Agency No.1180." + kin + INCOME_NOTE,
        []
      );
    }

    if (age < 30 || age >= 70) {
      if (remit <= 0) {
        return result(
          "NOT ELIGIBLE",
          "Age " + age + " is in a band that can qualify (16 to 29, or 70 or older, judged on 31 December). The National Tax Agency sets no fixed yen minimum for this band, but you still need 送金関係書類 showing you actually paid this person's living or education costs. A year with no remittance does not meet that.",
          []
        );
      }
      var why = "Age " + age + " is in a band that can qualify from 2023: 16 or older and under 30, or 70 or older, on 31 December. You entered a remittance of " + yen(remit) + " yen. There is no statutory minimum for this age, but the payments must be for living or education, made as needed, and made to this person. A transfer to someone else in the family does not cover them.";
      if (age >= 70) {
        why += " If they qualify, National Tax Agency No.1180 lists 480,000 yen for an elderly dependent who is not 同居老親等, and 580,000 yen for 同居老親等. The page treats 同居 as ordinarily living with you. A parent or grandparent whose home is abroad is not in the 580,000 yen row.";
      }
      why += INCOME_NOTE + NOT_A_WIPE;
      if (rel === "other") {
        return result(
          "CHECK DOCUMENTS",
          "Confirm this person is a relative within the 6th degree by blood or the 3rd by marriage. If they are, the age and remittance you entered fit a qualifying band. " + why,
          [DOCS.kinship, DOCS.remittance]
        );
      }
      return result("LIKELY ELIGIBLE", why, [DOCS.kinship, DOCS.remittance]);
    }

    /* 30 to 69 */
    if (!student && !disabled && remit < REMITTANCE_YEN) {
      return result(
        "NOT ELIGIBLE",
        "From 2023, a non-resident relative aged 30 to 69 is outside the dependent deduction unless they left Japan to study abroad, are a disabled person under the income-tax definition, or received at least 380,000 yen from you this year for living or education costs. Age " + age + ", remittance " + yen(remit) + " yen, with neither study nor disability selected, does not meet that test.",
        []
      );
    }
    if (remit <= 0) {
      return result(
        "NOT ELIGIBLE",
        "Age " + age + " is in the 30 to 69 band. Study abroad or disability can qualify a non-resident relative, but the National Tax Agency still requires 送金関係書類 for living or education payments you actually made to that person. A year with no remittance does not meet that. The 380,000 yen figure is a separate path, for people who are in neither of those two categories.",
        []
      );
    }

    var docs = [DOCS.kinship];
    var why30 = "Age " + age + " is in the 30 to 69 band (30 or older and under 70 on 31 December).";
    if (student) {
      docs.push(DOCS.study, DOCS.remittance);
      why30 += " You marked study abroad. That category is narrow: they had a home in Japan and left to study on a status equivalent to a student visa, shown by 留学ビザ等書類. A school enrollment letter alone is not that document.";
    }
    if (disabled) {
      if (docs.indexOf(DOCS.remittance) < 0) docs.push(DOCS.remittance);
      why30 += " You marked disability. The income-tax definition is specific, including certain official disability handbooks. It is not every illness.";
    }
    if (remit >= REMITTANCE_YEN) {
      docs.push(DOCS.remittance380);
      if (!student && !disabled) {
        why30 += " The remittance you entered, " + yen(remit) + " yen, is at least 380,000 yen. That is the third path: living or education payments from you to this person totaling at least 380,000 yen this year, shown by 38万円送金書類.";
      } else {
        why30 += " The remittance is also at least 380,000 yen, which is its own path. At year-end adjustment, 38万円送金書類 takes the place of the ordinary remittance documents if you use the money path. Use the document set for the path you claim.";
      }
    } else {
      why30 += " The remittance, " + yen(remit) + " yen, is under 380,000 yen. The study and disability paths have no statutory yen minimum, as long as real living or education payments were made to this person and you can document them.";
    }
    why30 += INCOME_NOTE + NOT_A_WIPE;
    if (rel === "other") {
      return result(
        "CHECK DOCUMENTS",
        "Confirm this person is a relative within the 6th degree by blood or the 3rd by marriage. If they are, the facts you entered fit a 30 to 69 path. " + why30,
        docs
      );
    }
    return result("LIKELY ELIGIBLE", why30, docs);
  }

  var CLAIMS = [
    {
      tag: "FALSE",
      title: "Foreign residents pay almost no resident tax.",
      why: "Resident tax is due if you have an address in a municipality on 1 January and your income is over the local threshold. The Ministry of Internal Affairs and Communications says this includes foreign nationals, and that the bill follows pay from 1 January to 31 December of the previous year. Leaving Japan on or after 2 January does not cancel it. Someone who was not living in Japan on 1 January is generally not charged that year's resident tax. That is a date rule, not a nationality exemption."
    },
    {
      tag: "FALSE",
      title: "Listing relatives abroad is a loophole that erases your tax.",
      why: "From 2016, a claim for a relative abroad needs relationship documents and remittance documents. From 2023, ages 30 to 69 are excluded unless study, disability, or remittances of at least 380,000 yen apply. The deduction subtracts a fixed amount from income. On National Tax Agency No.1180 those income-tax amounts are 380,000, 630,000, 480,000, or 580,000 yen depending on category. None of them sets the tax to zero. A claim that does not match the facts can be corrected, and extra tax can be added."
    },
    {
      tag: "FALSE",
      title: "You can list any relative who lives abroad.",
      why: "Since 2016 you need 親族関係書類 and 送金関係書類 (with a Japanese translation if they are not in Japanese). Since 2023, a relative aged 30 to 69 qualifies only in the three cases above. Each person needs their own remittance record. Money sent to one relative does not cover the others, and a lump sum meant to cover other years counts only in the year you sent it."
    },
    {
      tag: "TRUE",
      title: "A parent aged 70 or older who lives abroad can qualify.",
      why: "Age 70 or older on 31 December is one of the groups that can be a deduction-target dependent abroad, if they are your relative, you share livelihood, their income is within the ceiling, and you have the relationship and remittance documents. They are not 同居老親等, so the 580,000 yen income-tax row for a parent who lives with you does not apply. The elderly row for someone who does not live with you is 480,000 yen."
    },
    {
      tag: "FALSE",
      title: "A sibling aged 40 abroad qualifies if you send some money.",
      why: "Ages 30 to 69 need one of three facts: they left Japan to study on a student-visa equivalent, they are disabled under the income-tax definition, or your living and education payments to them this year are at least 380,000 yen. A smaller remittance, with neither of the other facts, is not enough."
    },
    {
      tag: "PARTLY",
      title: "There is no minimum remittance for ages 16 to 29, so you need not send money.",
      why: "The National Tax Agency sets no fixed yen minimum for relatives aged 16 to 29 or 70 or older. You still need 送金関係書類 showing that living or education payments were actually made to that person, as needed. No payment means you do not have those documents, and the claim is not allowed."
    },
    {
      tag: "FALSE",
      title: "English documents are fine without a Japanese translation.",
      why: "When 親族関係書類, 送金関係書類, 留学ビザ等書類, or 38万円送金書類 are in a foreign language, the rules require a Japanese translation as well."
    },
    {
      tag: "PARTLY",
      title: "The same claim also cuts resident tax.",
      why: "Municipal salary-payment reports use the same overseas categories: under 30 or 70 or older, or 30 to 69 if study, disability, or payments of at least 380,000 yen. When the deduction is allowed, it can lower the income used for the income-based part of resident tax. It does not remove the bill. Resident tax is still charged to a person with an address on 1 January, and it has a per-capita part as well as the income-based part."
    },
    {
      tag: "FALSE",
      title: "Sending 380,000 yen to one parent covers the other parent too.",
      why: "The 380,000 yen test and the remittance documents are per person. A payment to one relative counts for that relative only."
    }
  ];

  var api = { REMITTANCE_YEN: REMITTANCE_YEN, DOCS: DOCS, CLAIMS: CLAIMS, check: check };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ODD = api;
})(this);
